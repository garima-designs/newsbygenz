import type { Locale } from "@/i18n/config";
import type { Article, Show, Video } from "@/types";

export interface LocalizedArticleFields {
  title: string;
  titleHighlight?: string;
  excerpt: string;
  bodyHtml?: string;
  authorName: string;
  tag?: string;
}

export interface LocalizedShowFields {
  title: string;
}

export interface LocalizedVideoFields {
  title: string;
  tag: string;
}

export function hasHindiTranslation(
  article: Pick<Article, "translations" | "titleHi" | "bodyHi" | "body">
): boolean {
  const hiT = article.translations?.hi;
  const hiTitle = (hiT?.title || article.titleHi || "").trim();
  const hiBody = (hiT?.body || article.bodyHi || "").trim();
  return Boolean(hiTitle && hiBody);
}

export function hasEnglishTranslation(
  article: Pick<Article, "title" | "bodyHtml" | "body">
): boolean {
  const enTitle = (article.title || "").trim();
  const enBody = (article.bodyHtml || article.body.join("") || "").trim();
  return Boolean(enTitle && enBody);
}

/**
 * Filters article feeds when Hindi mode is active and the newsroom has disabled
 * showing English-only stories in Hindi feeds. Never applies machine translation.
 */
export function filterArticlesForLocale<
  T extends Pick<Article, "translations" | "titleHi" | "bodyHi" | "body">,
>(articles: readonly T[], locale: Locale, showEnglishInHindiMode = true): T[] {
  if (locale !== "hi" || showEnglishInHindiMode) {
    return [...articles];
  }
  return articles.filter((item) => hasHindiTranslation(item));
}

export function localized(article: Article, locale: Locale): LocalizedArticleFields;
export function localized(show: Show, locale: Locale): LocalizedShowFields;
export function localized(video: Video, locale: Locale): LocalizedVideoFields;
export function localized(
  item: Article | Show | Video,
  locale: Locale
): LocalizedArticleFields | LocalizedShowFields | LocalizedVideoFields {
  const useHindi = locale === "hi";

  if ("excerpt" in item) {
    const hiT = item.translations?.hi;
    const hiTitle = hiT?.title?.trim() || item.titleHi?.trim() || "";
    const hiExcerpt = hiT?.standfirst?.trim() || item.excerptHi?.trim() || "";
    const hiBody = hiT?.body?.trim() || item.bodyHi?.trim() || "";
    const hiHighlight = hiT?.heroHighlight?.trim() || item.titleHighlightHi?.trim() || "";

    const title = useHindi && hiTitle ? hiTitle : item.title || hiTitle;
    const titleHighlight =
      useHindi && hiTitle
        ? hiHighlight || undefined
        : item.titleHighlight || (!item.title?.trim() ? hiHighlight || undefined : undefined);

    return {
      title,
      titleHighlight,
      excerpt: useHindi && hiExcerpt ? hiExcerpt : item.excerpt || hiExcerpt,
      bodyHtml: useHindi && hiBody ? hiBody : item.bodyHtml || hiBody,
      authorName: useHindi && item.authorHi?.trim() ? item.authorHi : item.author.name,
      tag: useHindi && item.tagHi?.trim() ? item.tagHi : item.tag,
    };
  }

  if ("youtubeUrl" in item) {
    return {
      title: useHindi && item.titleHi?.trim() ? item.titleHi : item.title,
      tag: useHindi && item.tagHi?.trim() ? item.tagHi : item.tag,
    };
  }

  return {
    title: useHindi && item.titleHi?.trim() ? item.titleHi : item.title,
  };
}
