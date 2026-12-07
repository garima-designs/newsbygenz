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

export function localized(article: Article, locale: Locale): LocalizedArticleFields;
export function localized(show: Show, locale: Locale): LocalizedShowFields;
export function localized(video: Video, locale: Locale): LocalizedVideoFields;
export function localized(
  item: Article | Show | Video,
  locale: Locale
): LocalizedArticleFields | LocalizedShowFields | LocalizedVideoFields {
  const useHindi = locale === "hi";

  if ("excerpt" in item) {
    const title = useHindi && item.titleHi?.trim() ? item.titleHi : item.title;
    const titleHighlight =
      useHindi && item.titleHi?.trim()
        ? item.titleHighlightHi?.trim() || undefined
        : item.titleHighlight;

    return {
      title,
      titleHighlight,
      excerpt: useHindi && item.excerptHi?.trim() ? item.excerptHi : item.excerpt,
      bodyHtml: useHindi && item.bodyHi?.trim() ? item.bodyHi : item.bodyHtml,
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
