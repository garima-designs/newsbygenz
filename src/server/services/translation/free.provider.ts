import { prepareChunkedItems, reassembleChunkedItems } from "./chunking";
import {
  TranslationRetryableError,
  type TranslateBatchOptions,
  type TranslateBatchResult,
  type TranslationProvider,
} from "./types";

const FREE_TRANSLATE_ENDPOINT = "https://translate.googleapis.com/translate_a/single";
const FREE_MAX_CHUNK_CHARS = 1500;
const REQUEST_TIMEOUT_MS = 10_000;
const RETRY_DELAYS_MS = [450, 1100, 2400];
const CIRCUIT_PAUSE_MS = 15 * 60 * 1000; // 15 minutes
const CIRCUIT_FAILURE_THRESHOLD = 3;
const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

interface FreeCircuitState {
  consecutiveRateLimits: number;
  openUntilMs: number;
  lastError?: string;
}

const circuitState: FreeCircuitState = {
  consecutiveRateLimits: 0,
  openUntilMs: 0,
};

export function resetFreeProviderCircuitForTests(): void {
  circuitState.consecutiveRateLimits = 0;
  circuitState.openUntilMs = 0;
  circuitState.lastError = undefined;
}

export function getFreeProviderCircuitState(nowMs: number = Date.now()): {
  isOpen: boolean;
  openUntil?: string;
  consecutiveRateLimits: number;
} {
  const isOpen = circuitState.openUntilMs > nowMs;
  return {
    isOpen,
    openUntil: isOpen ? new Date(circuitState.openUntilMs).toISOString() : undefined,
    consecutiveRateLimits: circuitState.consecutiveRateLimits,
  };
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function defaultPauseRangeMs(): number {
  return 400 + Math.floor(Math.random() * 401);
}

/**
 * Defensively parses the nested array response from Google's unofficial `translate_a/single` endpoint:
 * `[[["translated part","source part",null,null,...], ...], null, "en", ...]`
 */
export function parseFreeTranslateResponse(payload: unknown): string {
  if (!Array.isArray(payload) || !Array.isArray(payload[0])) {
    throw new Error("Unexpected response structure from free translation endpoint.");
  }
  const sentences = payload[0] as unknown[];
  const pieces: string[] = [];
  for (const row of sentences) {
    if (Array.isArray(row) && typeof row[0] === "string") {
      pieces.push(row[0]);
    }
  }
  if (pieces.length === 0) {
    throw new Error("Free translation endpoint returned empty segments.");
  }
  return pieces.join("");
}

export interface FreeProviderOptions {
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  getPauseMs?: () => number;
  retryDelaysMs?: number[];
  nowImpl?: () => number;
}

/**
 * Keyless translation provider targeting Google's unofficial `translate_a/single` endpoint.
 * Unofficial endpoints may rate-limit or block servers; uses sequential pacing, retries,
 * ~1500-char chunking, and a 15-minute circuit breaker.
 */
export class FreeGoogleTranslateProvider implements TranslationProvider {
  readonly name = "free" as const;
  readonly supportsHtmlFormat = false;
  private readonly fetchImpl: typeof fetch;
  private readonly sleepImpl: (ms: number) => Promise<void>;
  private readonly getPauseMs: () => number;
  private readonly retryDelaysMs: number[];
  private readonly nowImpl: () => number;

  constructor(opts: FreeProviderOptions = {}) {
    this.fetchImpl = opts.fetchImpl ?? fetch;
    this.sleepImpl = opts.sleepImpl ?? defaultSleep;
    this.getPauseMs = opts.getPauseMs ?? defaultPauseRangeMs;
    this.retryDelaysMs = opts.retryDelaysMs ?? RETRY_DELAYS_MS;
    this.nowImpl = opts.nowImpl ?? (() => Date.now());
  }

  isConfigured(): boolean {
    return true;
  }

  private assertCircuitClosed(): void {
    const now = this.nowImpl();
    if (circuitState.openUntilMs > now) {
      const remainingMs = circuitState.openUntilMs - now;
      throw new TranslationRetryableError(
        `Free translation provider temporarily paused until ${new Date(circuitState.openUntilMs).toISOString()} after repeated rate limits.`,
        "CIRCUIT_OPEN",
        remainingMs
      );
    }
  }

  private recordRateLimitOrBlock(status: number): boolean {
    circuitState.consecutiveRateLimits += 1;
    circuitState.lastError = `HTTP ${status}`;
    if (circuitState.consecutiveRateLimits >= CIRCUIT_FAILURE_THRESHOLD) {
      circuitState.openUntilMs = this.nowImpl() + CIRCUIT_PAUSE_MS;
      return true;
    }
    return false;
  }

  private async translateSingleChunk(
    chunk: string,
    options: TranslateBatchOptions
  ): Promise<string> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= this.retryDelaysMs.length; attempt += 1) {
      this.assertCircuitClosed();

      const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
      const signal = options.signal
        ? AbortSignal.any([options.signal, timeoutSignal])
        : timeoutSignal;

      try {
        const usePost = chunk.length > 400;
        const baseParams = new URLSearchParams({
          client: "gtx",
          sl: options.source,
          tl: options.target,
          dt: "t",
        });

        let res: Response;
        if (usePost) {
          const form = new URLSearchParams();
          form.set("q", chunk);
          res = await this.fetchImpl(`${FREE_TRANSLATE_ENDPOINT}?${baseParams.toString()}`, {
            method: "POST",
            headers: {
              "content-type": "application/x-www-form-urlencoded;charset=UTF-8",
              "user-agent": DEFAULT_USER_AGENT,
              accept: "application/json, text/plain, */*",
            },
            body: form.toString(),
            signal,
          });
        } else {
          baseParams.set("q", chunk);
          res = await this.fetchImpl(`${FREE_TRANSLATE_ENDPOINT}?${baseParams.toString()}`, {
            method: "GET",
            headers: {
              "user-agent": DEFAULT_USER_AGENT,
              accept: "application/json, text/plain, */*",
            },
            signal,
          });
        }

        if (res.status === 429 || res.status === 403) {
          const openedNow = this.recordRateLimitOrBlock(res.status);
          if (openedNow) {
            throw new TranslationRetryableError(
              `Free translation circuit breaker opened for 15 minutes after HTTP ${res.status}.`,
              "CIRCUIT_OPEN",
              CIRCUIT_PAUSE_MS
            );
          }
          if (res.status === 429 && attempt < this.retryDelaysMs.length) {
            lastError = new TranslationRetryableError(
              `Free translation rate limited (HTTP 429).`,
              "RATE_LIMITED"
            );
            await this.sleepImpl(this.retryDelaysMs[attempt]!);
            continue;
          }
          throw new TranslationRetryableError(
            `Free translation endpoint blocked or rate limited (HTTP ${res.status}).`,
            "RATE_LIMITED"
          );
        }

        if (res.status >= 500 && res.status <= 599) {
          const err = new Error(`Free translation endpoint returned HTTP ${res.status}.`);
          if (attempt < this.retryDelaysMs.length) {
            lastError = err;
            await this.sleepImpl(this.retryDelaysMs[attempt]!);
            continue;
          }
          throw err;
        }

        if (!res.ok) {
          throw new Error(`Free translation endpoint returned HTTP ${res.status}.`);
        }

        const rawJson = (await res.json()) as unknown;
        const translatedText = parseFreeTranslateResponse(rawJson);
        circuitState.consecutiveRateLimits = 0;
        return translatedText;
      } catch (err) {
        if (options.signal?.aborted) {
          throw new Error("Translation request aborted.");
        }
        if (err instanceof TranslationRetryableError) {
          throw err;
        }
        const message = err instanceof Error ? err.message : "Network error";
        const isTransient = err instanceof DOMException || err instanceof TypeError;
        lastError = new Error(message);
        if (isTransient && attempt < this.retryDelaysMs.length) {
          await this.sleepImpl(this.retryDelaysMs[attempt]!);
          continue;
        }
        throw lastError;
      }
    }

    throw lastError ?? new Error("Free translation request failed.");
  }

  async translateBatch(
    texts: string[],
    options: TranslateBatchOptions
  ): Promise<TranslateBatchResult> {
    if (texts.length === 0) {
      return { translations: [], characters: 0 };
    }
    if (options.source === options.target) {
      return { translations: [...texts], characters: 0 };
    }
    this.assertCircuitClosed();

    const { chunks, mapping } = prepareChunkedItems(texts, FREE_MAX_CHUNK_CHARS);
    if (chunks.length === 0) {
      return { translations: [...texts], characters: 0 };
    }

    const translatedChunks: string[] = [];
    let characters = 0;

    for (let i = 0; i < chunks.length; i += 1) {
      const chunk = chunks[i]!;
      characters += chunk.length;
      if (i > 0) {
        const pause = this.getPauseMs();
        if (pause > 0) {
          await this.sleepImpl(pause);
        }
      }
      const out = await this.translateSingleChunk(chunk, options);
      translatedChunks.push(out);
    }

    return {
      translations: reassembleChunkedItems(texts, translatedChunks, mapping),
      characters,
    };
  }
}
