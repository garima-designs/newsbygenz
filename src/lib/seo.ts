import type { Metadata } from "next";
import { resolveLocale, type Locale } from "@/i18n/config";
import { SITE_CONFIG } from "@/lib/site.config";

export function resolveMetadataLocale(rawLang?: string | string[]): Locale {
  const candidate = Array.isArray(rawLang) ? rawLang[0] : rawLang;
  return candidate === "hi" ? "hi" : resolveLocale(candidate);
}

/**
 * Escapes `<` so embedded JSON-LD never closes a `<script>` element.
 */
export function serializeJsonLd(payload: unknown): string {
  return JSON.stringify(payload).replace(/</g, "\\u003c");
}

/**
 * Generates self-referencing canonical and reciprocal en-IN / hi-IN / x-default alternates
 * without reading cookies so search crawlers see consistent deterministic SEO metadata.
 */
export function buildBilingualAlternates(
  pathname: string,
  activeLang: Locale = "en",
  options: { includeHindi?: boolean; includeEnglish?: boolean; querySuffix?: string } = {}
): NonNullable<Metadata["alternates"]> {
  const normalizedPath =
    pathname === "/" ? "" : pathname.startsWith("/") ? pathname : `/${pathname}`;
  const extra = options.querySuffix ? `&${options.querySuffix.replace(/^[?&]/, "")}` : "";
  const extraEn = options.querySuffix ? `?${options.querySuffix.replace(/^[?&]/, "")}` : "";
  const enUrl = `${SITE_CONFIG.url}${normalizedPath}${extraEn}`;
  const hiUrl = `${SITE_CONFIG.url}${normalizedPath}?lang=hi${extra}`;
  const includeEn = options.includeEnglish !== false;
  const includeHi = options.includeHindi !== false;

  const languages: Record<string, string> = {};
  if (includeEn) languages["en-IN"] = enUrl;
  if (includeHi) languages["hi-IN"] = hiUrl;
  if (includeEn && includeHi) languages["x-default"] = enUrl;

  return {
    canonical: activeLang === "hi" && includeHi ? hiUrl : enUrl,
    ...(Object.keys(languages).length > 0 ? { languages } : {}),
  };
}

export function buildStaticPageMetadata(options: {
  pathname: string;
  title: string;
  description: string;
  lang?: Locale;
  noIndex?: boolean;
  includeHindi?: boolean;
}): Metadata {
  const activeLang = options.lang ?? "en";
  const alternates = options.noIndex
    ? undefined
    : buildBilingualAlternates(options.pathname, activeLang, {
        includeHindi: options.includeHindi,
      });
  const canonicalUrl =
    typeof alternates?.canonical === "string"
      ? alternates.canonical
      : `${SITE_CONFIG.url}${options.pathname === "/" ? "" : options.pathname}`;
  const ogImage = `${SITE_CONFIG.url}${SITE_CONFIG.brandAssets.logoHorizontal}`;

  return {
    title: options.title,
    description: options.description,
    ...(alternates ? { alternates } : {}),
    ...(options.noIndex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: "website",
      locale: activeLang === "hi" ? "hi_IN" : "en_IN",
      url: canonicalUrl,
      siteName: SITE_CONFIG.name,
      title: options.title,
      description: options.description,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: SITE_CONFIG.name,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: options.title,
      description: options.description,
      images: [ogImage],
    },
  };
}
