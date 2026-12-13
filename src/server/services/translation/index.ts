import { getTranslationUsageStatus } from "./budget";
import { getTranslationConfigSummary } from "./google.provider";
import type { TranslationProviderStatus } from "./types";

export * from "./types";
export * from "./chunking";
export * from "./google.provider";
export * from "./budget";
export * from "./html";
export * from "./pipeline";

export async function getTranslationServiceStatus(): Promise<TranslationProviderStatus> {
  const summary = getTranslationConfigSummary();
  const budget = await getTranslationUsageStatus();
  return {
    provider: summary.providerName,
    configured: summary.configured,
    reason: summary.reason,
    budget,
  };
}
