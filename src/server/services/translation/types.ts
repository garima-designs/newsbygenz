export type TranslationLocale = "en" | "hi";
export type TranslateFormat = "html" | "text";
export type TranslationProviderName = "free" | "libretranslate" | "google" | "none";

export interface TranslateBatchOptions {
  source: TranslationLocale;
  target: TranslationLocale;
  format?: TranslateFormat;
  signal?: AbortSignal;
}

export interface TranslateBatchResult {
  translations: string[];
  characters: number;
}

export interface TranslationProvider {
  readonly name: TranslationProviderName;
  readonly supportsHtmlFormat?: boolean;
  isConfigured(): boolean;
  translateBatch(texts: string[], options: TranslateBatchOptions): Promise<TranslateBatchResult>;
}

export class TranslationRetryableError extends Error {
  readonly code: "CIRCUIT_OPEN" | "RATE_LIMITED";
  readonly retryAfterMs: number;

  constructor(
    message: string,
    code: "CIRCUIT_OPEN" | "RATE_LIMITED" = "RATE_LIMITED",
    retryAfterMs = 15 * 60 * 1000
  ) {
    super(message);
    this.name = "TranslationRetryableError";
    this.code = code;
    this.retryAfterMs = retryAfterMs;
  }
}

export interface TranslationBudgetStatus {
  month: string;
  charactersUsed: number;
  budget: number;
  percentUsed: number;
  isWarning80: boolean;
  isPaused100: boolean;
}

export interface TranslationProviderStatus {
  provider: TranslationProviderName;
  providerLabel?: string;
  setupHint?: string;
  configured: boolean;
  reason?: string;
  circuitOpenUntil?: string;
  budget: TranslationBudgetStatus;
}
