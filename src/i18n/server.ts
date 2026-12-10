import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE_NAME, resolveLocale, type Locale } from "@/i18n/config";

export async function getRequestLocale(fallback: Locale = "en"): Promise<Locale> {
  try {
    const headerStore = await headers();
    const queryLocale = headerStore.get("x-kbg-locale");
    if (queryLocale) {
      return resolveLocale(queryLocale);
    }
  } catch {
    // Static or unit-test environment without request headers
  }

  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
    if (raw) return resolveLocale(raw);
  } catch {
    // Static or unit-test environment without request cookies
  }

  return fallback;
}
