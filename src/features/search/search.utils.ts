import type { Locale } from "@/i18n/config";
import { isArticleAvailableInLocale } from "@/i18n/localized";
import type { Article } from "@/types";

function scoreArticleMatch(
  article: Article,
  normalizedQuery: string,
  tokens: string[],
  locale?: Locale
): number {
  const hi = article.translations?.hi;
  const titleFields = (
    locale === "en"
      ? [article.title]
      : locale === "hi"
        ? [hi?.title ?? article.titleHi ?? ""]
        : [article.title, hi?.title ?? article.titleHi ?? ""]
  ).map((s) => s.toLowerCase());
  const tagFields = (
    locale === "en"
      ? [article.tag ?? "", article.category, ...(article.tags ?? [])]
      : locale === "hi"
        ? [article.tagHi ?? "", article.tag ?? "", article.category, ...(article.tags ?? [])]
        : [article.tag ?? "", article.tagHi ?? "", article.category, ...(article.tags ?? [])]
  ).map((s) => s.toLowerCase());
  const excerptFields = (
    locale === "en"
      ? [article.excerpt, article.heroImage.caption ?? ""]
      : locale === "hi"
        ? [hi?.standfirst ?? article.excerptHi ?? "", hi?.coverCaption ?? ""]
        : [article.excerpt, hi?.standfirst ?? article.excerptHi ?? "", hi?.coverCaption ?? ""]
  ).map((s) => s.toLowerCase());
  const bodyFields = (
    locale === "en"
      ? [(article.bodyHtml ?? article.body.join(" ")).replace(/<[^>]*>/g, " ")]
      : locale === "hi"
        ? [(hi?.body ?? article.bodyHi ?? "").replace(/<[^>]*>/g, " ")]
        : [
            (article.bodyHtml ?? article.body.join(" ")).replace(/<[^>]*>/g, " "),
            (hi?.body ?? article.bodyHi ?? "").replace(/<[^>]*>/g, " "),
          ]
  ).map((s) => s.toLowerCase());
  const authorFields = (
    locale === "en"
      ? [article.author.name]
      : locale === "hi"
        ? [article.authorHi ?? article.author.nameHi ?? article.author.name]
        : [article.author.name, article.authorHi ?? "", article.author.nameHi ?? ""]
  ).map((s) => s.toLowerCase());

  const allText = [
    ...titleFields,
    ...tagFields,
    ...excerptFields,
    ...bodyFields,
    ...authorFields,
  ].join(" ");
  if (!tokens.every((token) => allText.includes(token))) {
    return 0;
  }

  let score = 1;
  if (titleFields.some((f) => f.includes(normalizedQuery))) score += 100;
  else if (tokens.every((t) => titleFields.some((f) => f.includes(t)))) score += 60;

  if (tagFields.some((f) => f.includes(normalizedQuery))) score += 40;
  else if (tokens.some((t) => tagFields.some((f) => f.includes(t)))) score += 20;

  if (excerptFields.some((f) => f.includes(normalizedQuery))) score += 15;
  else if (tokens.every((t) => excerptFields.some((f) => f.includes(t)))) score += 8;

  if (bodyFields.some((f) => f.includes(normalizedQuery))) score += 5;

  if (authorFields.some((f) => f.includes(normalizedQuery))) score += 10;

  return score;
}

export type SearchDateRange = "any" | "7d" | "30d";
export type SearchSortOrder = "relevance" | "latest" | "popular";

export interface SearchFilterOptions {
  locale?: Locale;
  limit?: number;
  category?: string;
  dateRange?: SearchDateRange;
  sort?: SearchSortOrder;
}

/**
 * Filters and ranks published articles against a query string across localized
 * titles, excerpts, tags, categories, and author names. When `options.locale`
 * is specified, restricts results strictly to articles published in that language.
 */
export function filterArticlesByQuery(
  articles: readonly Article[],
  rawQuery: string,
  options: SearchFilterOptions = {}
): Article[] {
  const normalizedQuery = rawQuery.trim().toLowerCase();
  if (!normalizedQuery) {
    return [];
  }

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return [];
  }

  const nowMs = Date.now();
  const minPublishedMs =
    options.dateRange === "7d"
      ? nowMs - 7 * 24 * 60 * 60 * 1000
      : options.dateRange === "30d"
        ? nowMs - 30 * 24 * 60 * 60 * 1000
        : null;
  const normalizedCategory = options.category?.trim().toLowerCase() || "";

  const scored = articles
    .filter((article) => {
      if (article.status !== "published") return false;
      const publishedMs = new Date(article.publishedAt).getTime();
      if (publishedMs > nowMs) return false;
      if (minPublishedMs !== null && publishedMs < minPublishedMs) return false;
      if (normalizedCategory && article.category.toLowerCase() !== normalizedCategory) {
        return false;
      }
      if (options.locale && !isArticleAvailableInLocale(article, options.locale)) {
        return false;
      }
      return true;
    })
    .map((article, index) => {
      const baseScore = scoreArticleMatch(article, normalizedQuery, tokens, options.locale);
      const localeBoost =
        baseScore > 0 &&
        options.locale === "hi" &&
        (article.translations?.hi?.title ?? article.titleHi ?? "")
          .toLowerCase()
          .includes(normalizedQuery)
          ? 2
          : 0;
      return {
        article,
        index,
        score: baseScore > 0 ? baseScore + localeBoost : 0,
      };
    })
    .filter((entry) => entry.score > 0);

  const sortOrder = options.sort ?? "relevance";
  scored.sort((a, b) => {
    if (sortOrder === "latest") {
      return (
        new Date(b.article.publishedAt).getTime() - new Date(a.article.publishedAt).getTime() ||
        b.score - a.score
      );
    }
    if (sortOrder === "popular") {
      return (
        (b.article.views ?? 0) - (a.article.views ?? 0) ||
        new Date(b.article.publishedAt).getTime() - new Date(a.article.publishedAt).getTime() ||
        b.score - a.score
      );
    }
    if (b.score !== a.score) return b.score - a.score;
    return a.index - b.index;
  });

  const results = scored.map((entry) => entry.article);
  if (options.limit !== undefined) {
    return results.slice(0, Math.max(0, options.limit));
  }

  return results;
}
