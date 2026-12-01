export const SUPPORTED_LOCALES = ["en", "hi"] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE_NAME = "kbg-locale";

export function resolveLocale(raw?: string | null): Locale {
  if (!raw) return DEFAULT_LOCALE;
  const normalized = raw.trim().toLowerCase();
  if (normalized === "hi" || normalized.startsWith("hi-")) {
    return "hi";
  }
  return DEFAULT_LOCALE;
}

export function getLocaleTag(locale: Locale): string {
  return locale === "hi" ? "hi-IN" : "en-IN";
}
