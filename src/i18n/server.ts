import { cookies } from "next/headers";
import { LOCALE_COOKIE_NAME, resolveLocale, type Locale } from "@/i18n/config";

export async function getRequestLocale(fallback: Locale = "en"): Promise<Locale> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  if (!raw) return fallback;
  return resolveLocale(raw);
}
