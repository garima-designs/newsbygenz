export type TranslationLocale = "en" | "hi";
export type TranslateFormat = "html" | "text";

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
  readonly name: "google" | "none";
  isConfigured(): boolean;
  translateBatch(texts: string[], options: TranslateBatchOptions): Promise<TranslateBatchResult>;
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
  provider: "google" | "none";
  configured: boolean;
  reason?: string;
  budget: TranslationBudgetStatus;
}
