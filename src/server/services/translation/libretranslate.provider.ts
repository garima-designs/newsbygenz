import {
  groupChunksIntoBatches,
  MAX_TRANSLATE_CHUNK_CHARS,
  prepareChunkedItems,
  reassembleChunkedItems,
} from "./chunking";
import type { TranslateBatchOptions, TranslateBatchResult, TranslationProvider } from "./types";

const DEFAULT_LIBRETRANSLATE_URL = "http://127.0.0.1:5000";
const REQUEST_TIMEOUT_MS = 10_000;
const RETRY_DELAYS_MS = [350, 900, 2000];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

export class LibreTranslateProvider implements TranslationProvider {
  readonly name = "libretranslate" as const;
  readonly supportsHtmlFormat = true;
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(
    baseUrl: string = DEFAULT_LIBRETRANSLATE_URL,
    apiKey = "",
    fetchImpl: typeof fetch = fetch
  ) {
    this.baseUrl = (baseUrl.trim() || DEFAULT_LIBRETRANSLATE_URL).replace(/\/+$/, "");
    this.apiKey = apiKey.trim();
    this.fetchImpl = fetchImpl;
  }

  isConfigured(): boolean {
    return /^https?:\/\//i.test(this.baseUrl);
  }

  private async translateSingleItem(text: string, options: TranslateBatchOptions): Promise<string> {
    const format = options.format ?? "html";
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
      const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
      const signal = options.signal
        ? AbortSignal.any([options.signal, timeoutSignal])
        : timeoutSignal;

      try {
        const res = await this.fetchImpl(`${this.baseUrl}/translate`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            q: text,
            source: options.source,
            target: options.target,
            format,
            ...(this.apiKey ? { api_key: this.apiKey } : {}),
          }),
          signal,
        });

        if (!res.ok) {
          const retryable = isRetryableStatus(res.status);
          const err = new Error(`LibreTranslate returned HTTP ${res.status}.`);
          if (retryable && attempt < RETRY_DELAYS_MS.length) {
            lastError = err;
            await sleep(RETRY_DELAYS_MS[attempt]!);
            continue;
          }
          throw err;
        }

        const json = (await res.json()) as { translatedText?: string };
        if (typeof json?.translatedText !== "string") {
          throw new Error("LibreTranslate returned an invalid response payload.");
        }
        return json.translatedText;
      } catch (err) {
        if (options.signal?.aborted) {
          throw new Error("Translation request aborted.");
        }
        const rawMsg = err instanceof Error ? err.message : "Network error";
        const safeMsg = this.apiKey ? rawMsg.replace(this.apiKey, "[REDACTED]") : rawMsg;
        const isTransient =
          err instanceof DOMException ||
          err instanceof TypeError ||
          safeMsg.includes("HTTP 429") ||
          safeMsg.includes("HTTP 5");
        lastError = new Error(safeMsg);
        if (isTransient && attempt < RETRY_DELAYS_MS.length) {
          await sleep(RETRY_DELAYS_MS[attempt]!);
          continue;
        }
        throw lastError;
      }
    }

    throw lastError ?? new Error("LibreTranslate request failed.");
  }

  async translateBatch(
    texts: string[],
    options: TranslateBatchOptions
  ): Promise<TranslateBatchResult> {
    if (!this.isConfigured()) {
      throw new Error("LIBRETRANSLATE_URL must be an http(s) URL.");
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
      for (const chunk of batch) {
        characters += chunk.length;
        const out = await this.translateSingleItem(chunk, options);
        translatedChunks.push(out);
      }
    }

    return {
      translations: reassembleChunkedItems(texts, translatedChunks, mapping),
      characters,
    };
  }
}
