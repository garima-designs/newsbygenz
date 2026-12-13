import {
  groupChunksIntoBatches,
  MAX_TRANSLATE_CHUNK_CHARS,
  prepareChunkedItems,
  reassembleChunkedItems,
} from "./chunking";
import { FreeGoogleTranslateProvider } from "./free.provider";
import { LibreTranslateProvider } from "./libretranslate.provider";
import type {
  TranslateBatchOptions,
  TranslateBatchResult,
  TranslationProvider,
  TranslationProviderName,
} from "./types";

const GOOGLE_TRANSLATE_V2_ENDPOINT = "https://translation.googleapis.com/language/translate/v2";
const REQUEST_TIMEOUT_MS = 10_000;
const RETRY_DELAYS_MS = [350, 900, 2000];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

export class NoneTranslationProvider implements TranslationProvider {
  readonly name = "none" as const;

  isConfigured(): boolean {
    return false;
  }

  async translateBatch(texts: string[]): Promise<TranslateBatchResult> {
    if (texts.length === 0) return { translations: [], characters: 0 };
    throw new Error(
      "Auto-translation is not configured (set TRANSLATE_PROVIDER=google and API key)."
    );
  }
}

export class GoogleCloudTranslationProvider implements TranslationProvider {
  readonly name = "google" as const;
  readonly supportsHtmlFormat = true;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(apiKey: string, fetchImpl: typeof fetch = fetch) {
    this.apiKey = apiKey.trim();
    this.fetchImpl = fetchImpl;
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  private async callBatchWithRetry(
    batch: string[],
    options: TranslateBatchOptions
  ): Promise<string[]> {
    const format = options.format ?? "html";
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
      const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
      const signal = options.signal
        ? AbortSignal.any([options.signal, timeoutSignal])
        : timeoutSignal;

      try {
        const res = await this.fetchImpl(GOOGLE_TRANSLATE_V2_ENDPOINT, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-goog-api-key": this.apiKey,
          },
          body: JSON.stringify({
            q: batch,
            source: options.source,
            target: options.target,
            format,
          }),
          signal,
        });

        if (!res.ok) {
          const retryable = isRetryableStatus(res.status);
          // Never embed raw headers or keys in thrown error text.
          const err = new Error(`Google Translation API returned HTTP ${res.status}.`);
          if (retryable && attempt < RETRY_DELAYS_MS.length) {
            lastError = err;
            await sleep(RETRY_DELAYS_MS[attempt]!);
            continue;
          }
          throw err;
        }

        const json = (await res.json()) as {
          data?: { translations?: Array<{ translatedText?: string }> };
        };
        const translated = json.data?.translations;
        if (!Array.isArray(translated) || translated.length !== batch.length) {
          throw new Error("Google Translation API returned mismatched translation count.");
        }

        return translated.map((entry, idx) =>
          typeof entry?.translatedText === "string" ? entry.translatedText : (batch[idx] ?? "")
        );
      } catch (error) {
        if (options.signal?.aborted) {
          throw new Error("Translation request aborted.");
        }
        const message =
          error instanceof Error
            ? error.message.replace(this.apiKey, "[REDACTED]")
            : "Network error";
        const isTimeoutOrNetwork =
          error instanceof DOMException ||
          error instanceof TypeError ||
          message.includes("HTTP 429") ||
          message.includes("HTTP 5");
        lastError = new Error(message);
        if (isTimeoutOrNetwork && attempt < RETRY_DELAYS_MS.length) {
          await sleep(RETRY_DELAYS_MS[attempt]!);
          continue;
        }
        throw lastError;
      }
    }

    throw lastError ?? new Error("Google Translation API request failed.");
  }

  async translateBatch(
    texts: string[],
    options: TranslateBatchOptions
  ): Promise<TranslateBatchResult> {
    if (!this.isConfigured()) {
      throw new Error("GOOGLE_TRANSLATE_API_KEY is missing.");
    }
    if (texts.length === 0) {
      return { translations: [], characters: 0 };
    }
    if (options.source === options.target) {
      return { translations: [...texts], characters: 0 };
    }

    const { chunks, mapping } = prepareChunkedItems(texts, MAX_TRANSLATE_CHUNK_CHARS);
    if (chunks.length === 0) {
      return { translations: [...texts], characters: 0 };
    }

    const batches = groupChunksIntoBatches(chunks, MAX_TRANSLATE_CHUNK_CHARS);
    const translatedChunks: string[] = [];
    let characters = 0;

    for (const batch of batches) {
      for (const q of batch) {
        characters += q.length;
      }
      const batchOut = await this.callBatchWithRetry(batch, options);
      translatedChunks.push(...batchOut);
    }

    return {
      translations: reassembleChunkedItems(texts, translatedChunks, mapping),
      characters,
    };
  }
}

let testOverrideProvider: TranslationProvider | null = null;

export function setTranslationProviderForTests(provider: TranslationProvider | null): void {
  testOverrideProvider = provider;
}

export function getSelectedTranslationDriver(): TranslationProviderName {
  const raw = (process.env.TRANSLATE_PROVIDER || "free").trim().toLowerCase();
  if (raw === "none") return "none";
  if (raw === "google") return "google";
  if (raw === "libretranslate") return "libretranslate";
  return "free";
}

export function getTranslationConfigSummary(): {
  providerName: TranslationProviderName;
  configured: boolean;
  reason?: string;
} {
  if (testOverrideProvider) {
    return {
      providerName: testOverrideProvider.name,
      configured: testOverrideProvider.isConfigured(),
      reason: testOverrideProvider.isConfigured() ? undefined : "Mock provider disabled",
    };
  }
  const driver = getSelectedTranslationDriver();
  if (driver === "none") {
    return {
      providerName: "none",
      configured: false,
      reason: "TRANSLATE_PROVIDER=none",
    };
  }
  if (driver === "google") {
    const apiKey = (process.env.GOOGLE_TRANSLATE_API_KEY || "").trim();
    if (!apiKey) {
      return {
        providerName: "google",
        configured: false,
        reason: "GOOGLE_TRANSLATE_API_KEY is missing",
      };
    }
    return { providerName: "google", configured: true };
  }
  if (driver === "libretranslate") {
    const url = (process.env.LIBRETRANSLATE_URL || "http://127.0.0.1:5000").trim();
    const valid = /^https?:\/\//i.test(url);
    return {
      providerName: "libretranslate",
      configured: valid,
      reason: valid ? undefined : "LIBRETRANSLATE_URL must be a valid http(s) URL",
    };
  }
  return {
    providerName: "free",
    configured: true,
  };
}

export function getTranslationProvider(): TranslationProvider {
  if (testOverrideProvider) {
    return testOverrideProvider;
  }
  const driver = getSelectedTranslationDriver();
  if (driver === "none") {
    return new NoneTranslationProvider();
  }
  if (driver === "google") {
    const apiKey = (process.env.GOOGLE_TRANSLATE_API_KEY || "").trim();
    return apiKey ? new GoogleCloudTranslationProvider(apiKey) : new NoneTranslationProvider();
  }
  if (driver === "libretranslate") {
    const url = (process.env.LIBRETRANSLATE_URL || "http://127.0.0.1:5000").trim();
    const apiKey = (process.env.LIBRETRANSLATE_API_KEY || "").trim();
    return new LibreTranslateProvider(url, apiKey);
  }
  return new FreeGoogleTranslateProvider();
}
