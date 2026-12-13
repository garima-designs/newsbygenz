"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { getPillClassName } from "@/components/ui/Pill";
import { SafeImage } from "@/components/ui/SafeImage";
import { useLocale, useMessages } from "@/i18n/context";
import { filterArticlesForLocale, localized } from "@/i18n/localized";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import { formatPublishedDate, formatReadTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Article } from "@/types";
import { ArticleCard } from "./ArticleCard";

export type ArchiveSortOption = "latest" | "popular";

interface ArchiveListingBlockProps {
  initialArticles: readonly Article[];
  total: number;
  pageSize?: number;
  initialPage?: number;
  initialSort?: ArchiveSortOption;
  showFeaturedFirst?: boolean;
  fetchQuery: {
    category?: string;
    tag?: string;
    author?: string;
  };
  badgeMode?: "category" | "tag";
  defaultBadgeLabel?: string;
  emptyState: ReactNode;
}

const ARCHIVE_GRID_CLASSES: Record<2 | 3 | 4, string> = {
  2: "grid auto-rows-fr grid-cols-1 items-stretch gap-5 sm:grid-cols-2",
  3: "grid auto-rows-fr grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid auto-rows-fr grid-cols-1 items-stretch gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-4",
};

export function ArchiveListingBlock({
  initialArticles,
  total: initialTotal,
  pageSize = 12,
  initialPage = 1,
  initialSort = "latest",
  showFeaturedFirst = true,
  fetchQuery,
  badgeMode = "tag",
  defaultBadgeLabel = "",
  emptyState,
}: ArchiveListingBlockProps) {
  const { locale } = useLocale();
  const messages = useMessages();
  const { activeCategories } = useSiteSettings();

  const [articles, setArticles] = useState<Article[]>(() =>
    filterArticlesForLocale(initialArticles, locale)
  );
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(initialPage);
  const [sort, setSort] = useState<ArchiveSortOption>(initialSort);
  const [loadingSort, setLoadingSort] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const resetKey = `${locale}|${initialSort}|${fetchQuery.category ?? ""}|${fetchQuery.tag ?? ""}|${fetchQuery.author ?? ""}|${initialArticles.map((a) => a.id).join(",")}`;
  const [prevResetKey, setPrevResetKey] = useState(resetKey);

  if (prevResetKey !== resetKey) {
    setPrevResetKey(resetKey);
    setArticles(filterArticlesForLocale(initialArticles, locale));
    setTotal(initialTotal);
    setPage(initialPage);
    setSort(initialSort);
  }

  function buildApiUrl(targetPage: number, targetSort: ArchiveSortOption) {
    const qs = new URLSearchParams();
    if (fetchQuery.category) qs.set("category", fetchQuery.category);
    if (fetchQuery.tag) qs.set("tag", fetchQuery.tag);
    if (fetchQuery.author) qs.set("author", fetchQuery.author);
    qs.set("sort", targetSort);
    qs.set("page", String(targetPage));
    qs.set("limit", String(pageSize));
    qs.set("lang", locale);
    return `/api/articles?${qs.toString()}`;
  }

  async function handleSortChange(nextSort: ArchiveSortOption) {
    if (nextSort === sort || loadingSort) return;
    setSort(nextSort);
    setLoadingSort(true);

    try {
      const url = new URL(window.location.href);
      if (nextSort === "latest") url.searchParams.delete("sort");
      else url.searchParams.set("sort", nextSort);
      url.searchParams.delete("page");
      window.history.replaceState(null, "", url.pathname + url.search);

      const res = await fetch(buildApiUrl(1, nextSort), { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: Article[]; total?: number };
      const nextItems = filterArticlesForLocale(data.items ?? [], locale);
      setArticles(nextItems);
      setTotal(typeof data.total === "number" ? data.total : nextItems.length);
      setPage(1);
    } catch {
      // Keep current list cleanly if offline
    } finally {
      setLoadingSort(false);
    }
  }

  async function handleLoadMore() {
    if (loadingMore || articles.length >= total) return;
    const nextPage = page + 1;
    setLoadingMore(true);

    try {
      const res = await fetch(buildApiUrl(nextPage, sort), { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: Article[]; total?: number };
      const incoming = filterArticlesForLocale(data.items ?? [], locale);
      setArticles((prev) => {
        const seen = new Set(prev.map((a) => a.id));
        const unique = incoming.filter((a) => !seen.has(a.id));
        return [...prev, ...unique];
      });
      if (typeof data.total === "number") setTotal(data.total);
      setPage(nextPage);
    } catch {
      // Non-fatal
    } finally {
      setLoadingMore(false);
    }
  }

  function resolveBadge(article: Article) {
    if (badgeMode === "category") {
      return resolveCategoryDisplayName(
        article.category,
        locale,
        activeCategories,
        messages.categories
      );
    }
    return (
      localized(article, locale).tag ||
      resolveCategoryDisplayName(article.category, locale, activeCategories, messages.categories) ||
      defaultBadgeLabel
    );
  }

  if (articles.length === 0) {
    return <div className="mt-8">{emptyState}</div>;
  }

  const leadArticle = showFeaturedFirst ? articles[0] : undefined;
  const gridArticles = leadArticle ? articles.slice(1) : articles;
  const hasMore = articles.length < total;

  return (
    <div className="mt-6 space-y-8">
      {/* Sort + Count Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold text-muted">
          {locale === "hi"
            ? `${articles.length} / ${total} लेख दिखाए जा रहे हैं`
            : `Showing ${articles.length} of ${total} ${total === 1 ? "story" : "stories"}`}
        </p>
        <div
          role="group"
          aria-label={locale === "hi" ? "लेख क्रमबद्ध करें" : "Sort stories"}
          className="inline-flex items-center rounded-pill border border-border bg-surface p-1 shadow-card"
        >
          <button
            type="button"
            onClick={() => void handleSortChange("latest")}
            aria-pressed={sort === "latest"}
            className={cn(
              "rounded-pill px-3.5 py-1.5 text-xs font-bold transition-colors",
              sort === "latest"
                ? "bg-brand-blue text-on-brand"
                : "text-muted hover:text-text"
            )}
          >
            {messages.article.sortLatest}
          </button>
          <button
            type="button"
            onClick={() => void handleSortChange("popular")}
            aria-pressed={sort === "popular"}
            className={cn(
              "rounded-pill px-3.5 py-1.5 text-xs font-bold transition-colors",
              sort === "popular"
                ? "bg-brand-blue text-on-brand"
                : "text-muted hover:text-text"
            )}
          >
            {messages.article.sortPopular}
          </button>
        </div>
      </div>

      {/* Featured Lead Story (Full Width, Image Left / Text Right) */}
      {leadArticle && (
        <Link
          href={`/article/${leadArticle.slug}`}
          className={cn(
            "group grid overflow-hidden rounded-card border border-border bg-surface shadow-card transition-shadow hover:shadow-glass lg:grid-cols-12 dark:bg-surface-glass",
            loadingSort && "opacity-70"
          )}
        >
          <div className="relative aspect-video w-full bg-bg-elevated lg:col-span-7 lg:aspect-[16/10]">
            <SafeImage
              src={leadArticle.heroImage.src}
              alt={leadArticle.heroImage.alt}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 680px"
              className="object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none"
              style={{
                objectPosition: `${leadArticle.heroImage.focalPoint.x}% ${leadArticle.heroImage.focalPoint.y}%`,
              }}
            />
          </div>
          <div className="flex flex-col justify-between gap-4 p-6 lg:col-span-5 lg:p-8">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className={getPillClassName("red", "sm")}>{resolveBadge(leadArticle)}</span>
              </div>
              <h2 className="font-heading text-2xl leading-snug font-bold text-text transition-colors group-hover:text-brand-blue sm:text-3xl">
                {localized(leadArticle, locale).title}
              </h2>
              <p className="line-clamp-3 text-sm leading-relaxed text-muted">
                {localized(leadArticle, locale).excerpt}
              </p>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted">
              <span className="font-semibold text-text">
                {localized(leadArticle, locale).authorName}
              </span>
              <span>
                {formatPublishedDate(leadArticle.publishedAt, locale)} •{" "}
                {formatReadTime(leadArticle.readTimeMinutes, locale)}
              </span>
            </div>
          </div>
        </Link>
      )}

      {/* Remaining Grid Stories — B3 Full-Width Row Rules (never leave empty space on N=1..3) */}
      {gridArticles.length === 1 && (
        <ArticleCard
          article={gridArticles[0]}
          layout="spotlight"
          badgeLabel={resolveBadge(gridArticles[0])}
          pillVariant="white-blue"
        />
      )}

      {gridArticles.length >= 2 && (
        <div
          className={cn(
            gridArticles.length === 2
              ? ARCHIVE_GRID_CLASSES[2]
              : gridArticles.length === 3
                ? ARCHIVE_GRID_CLASSES[3]
                : ARCHIVE_GRID_CLASSES[4],
            loadingSort && "opacity-70"
          )}
        >
          {gridArticles.map((article) => (
            <ArticleCard
              key={article.id}
              article={article}
              badgeLabel={resolveBadge(article)}
              pillVariant="white-blue"
              className="w-full sm:w-full lg:w-full xl:w-full"
            />
          ))}
        </div>
      )}

      {/* Load More Pagination */}
      {hasMore && (
        <div className="flex justify-center pt-4">
          <button
            type="button"
            onClick={() => void handleLoadMore()}
            disabled={loadingMore}
            className="btn-press inline-flex min-h-11 items-center gap-2 rounded-pill border border-border-strong bg-surface-glass px-7 py-2.5 font-heading text-sm font-bold text-text shadow-card transition-colors hover:border-brand-blue hover:text-brand-blue disabled:opacity-60"
          >
            {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{messages.article.loadMore}</span>
          </button>
        </div>
      )}
    </div>
  );
}
