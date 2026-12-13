import { getTranslationUsageStatus } from "./budget";
import { getFreeProviderCircuitState } from "./free.provider";
import { getTranslationConfigSummary, getTranslationProvider } from "./google.provider";
import type { TranslationLocale, TranslationProviderStatus } from "./types";

export * from "./types";
export * from "./chunking";
export * from "./free.provider";
export * from "./libretranslate.provider";
export * from "./google.provider";
export * from "./budget";
export * from "./html";
export * from "./pipeline";

/** Convenience pluggable `translate(texts, from, to, { html })` entry point. */
export async function translate(
  texts: string[],
  from: TranslationLocale,
  to: TranslationLocale,
  opts?: { html?: boolean; signal?: AbortSignal }
): Promise<string[]> {
  const provider = getTranslationProvider();
  if (!provider.isConfigured()) {
    throw new Error("Translation provider is disabled or not configured.");
  }
  const res = await provider.translateBatch(texts, {
    source: from,
    target: to,
    format: opts?.html ? "html" : "text",
    signal: opts?.signal,
  });
  return res.translations;
}

export async function getTranslationServiceStatus(): Promise<TranslationProviderStatus> {
  const summary = getTranslationConfigSummary();
  const budget = await getTranslationUsageStatus();
  const circuit = summary.providerName === "free" ? getFreeProviderCircuitState() : null;
  return {
    provider: summary.providerName,
    configured: summary.configured,
    reason: circuit?.isOpen ? `Circuit breaker open until ${circuit.openUntil}` : summary.reason,
    circuitOpenUntil: circuit?.openUntil,
    budget,
  };
}
