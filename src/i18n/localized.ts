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

export function localizedAuthor(
  author: Pick<Article["author"], "name" | "nameHi" | "bio" | "bioHi" | "title" | "titleHi">,
  locale: Locale
): { name: string; bio: string; title: string } {
  const useHindi = locale === "hi";
  return {
    name: useHindi && author.nameHi?.trim() ? author.nameHi.trim() : author.name,
    bio: useHindi && author.bioHi?.trim() ? author.bioHi.trim() : author.bio || "",
    title: useHindi && author.titleHi?.trim() ? author.titleHi.trim() : author.title || "",
  };
}

export interface LocalizedShowFields {
  title: string;
}

export interface LocalizedVideoFields {
  title: string;
  tag: string;
}

export function hasMeaningfulHtmlOrText(raw?: string | null): boolean {
  if (!raw) return false;
  const str = String(raw).trim();
  if (!str) return false;
  if (/<(img|iframe|video|audio)\b|data-embed-provider=/i.test(str)) {
    return true;
  }
  const plain = str
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > 0;
}

export function hasHindiTranslation(
  article: Pick<Article, "translations" | "titleHi" | "bodyHi" | "body">
): boolean {
  const hiT = article.translations?.hi;
  const hiTitle = (hiT?.title || article.titleHi || "").trim();
  const hiBody = hiT?.body || article.bodyHi || "";
  return Boolean(hiTitle) && hasMeaningfulHtmlOrText(hiBody);
}

export function hasEnglishTranslation(
  article: Pick<Article, "title" | "bodyHtml" | "body">
): boolean {
  const enTitle = (article.title || "").trim();
  const enBody = article.bodyHtml || (article.body ?? []).join(" ");
  return Boolean(enTitle) && hasMeaningfulHtmlOrText(enBody);
}

export function isArticleAvailableInLocale(
  article: Pick<Article, "title" | "bodyHtml" | "body" | "translations" | "titleHi" | "bodyHi">,
  locale: Locale
): boolean {
  return locale === "hi" ? hasHindiTranslation(article) : hasEnglishTranslation(article);
}

/**
 * Strictly filters article lists to stories available in the active language `L`.
 * English listings only include articles with non-empty English title + body;
 * Hindi listings only include articles with non-empty manual Hindi title + body.
 */
export function filterArticlesForLocale<
  T extends Pick<Article, "title" | "bodyHtml" | "body" | "translations" | "titleHi" | "bodyHi">,
>(articles: readonly T[], locale: Locale): T[] {
  return articles.filter((item) => isArticleAvailableInLocale(item, locale));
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
      authorName:
        useHindi && (item.authorHi?.trim() || item.author.nameHi?.trim())
          ? item.authorHi?.trim() || item.author.nameHi?.trim() || item.author.name
          : item.author.name,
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
