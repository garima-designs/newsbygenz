"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { AdaptiveEditorialImage } from "@/components/ui/AdaptiveEditorialImage";
import { getPillClassName } from "@/components/ui/Pill";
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
  const pathname = usePathname() || "/latest";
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
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.max(1, Math.min(page, totalPages));

  function buildPageHref(targetPage: number) {
    const qs = new URLSearchParams();
    if (sort === "popular") qs.set("sort", "popular");
    if (fetchQuery.tag) qs.set("tag", fetchQuery.tag);
    if (targetPage > 1) qs.set("page", String(targetPage));
    const queryStr = qs.toString();
    return queryStr ? `${pathname}?${queryStr}` : pathname;
  }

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
              "rounded-pill px-3.5 py-1.5 text-xs font-bold transition-[background-color,color] duration-200",
              sort === "latest"
                ? "bg-[linear-gradient(180deg,#2864F5_0%,#0646DE_55%,#0037BF_100%)] text-on-brand shadow-[inset_0_1px_1px_rgba(255,255,255,0.26)]"
                : "text-[var(--text-secondary)] hover:text-[var(--heading)]"
            )}
          >
            {messages.article.sortLatest}
          </button>
          <button
            type="button"
            onClick={() => void handleSortChange("popular")}
            aria-pressed={sort === "popular"}
            className={cn(
              "rounded-pill px-3.5 py-1.5 text-xs font-bold transition-[background-color,color] duration-200",
              sort === "popular"
                ? "bg-[linear-gradient(180deg,#2864F5_0%,#0646DE_55%,#0037BF_100%)] text-on-brand shadow-[inset_0_1px_1px_rgba(255,255,255,0.26)]"
                : "text-[var(--text-secondary)] hover:text-[var(--heading)]"
            )}
          >
            {messages.article.sortPopular}
          </button>
        </div>
      </div>

      {/* Featured Lead Story (Full Width, Image Left / Text Right, Strictly Stationary Image) */}
      {leadArticle && (
        <Link
          href={`/article/${leadArticle.slug}`}
          className={cn(
            "card-interactive group relative grid overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-card transition-[background-color,border-color,box-shadow] duration-200 ease-[var(--ease-out)] hover:border-border-strong hover:bg-[var(--surface-card-hover)] hover:shadow-glass focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:grid-cols-12 dark:bg-surface-glass",
            loadingSort && "opacity-70"
          )}
        >
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-bg-elevated lg:col-span-6 lg:aspect-[16/10] xl:col-span-7">
            <AdaptiveEditorialImage
              article={leadArticle}
              src={leadArticle.heroImage.src}
              alt={leadArticle.heroImage.alt}
              blurDataURL={leadArticle.heroImage.blurDataURL}
              priority
              variant="card"
              focalPoint={leadArticle.heroImage.focalPoint}
              sizes="(max-width: 1024px) 100vw, 720px"
              className="card-interactive-img"
            />
          </div>
          <div className="flex min-w-0 flex-col justify-between gap-4 p-5 sm:p-6 lg:col-span-6 lg:p-8 xl:col-span-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className={getPillClassName("red", "sm")}>{resolveBadge(leadArticle)}</span>
              </div>
              <h2 className="font-heading text-xl leading-snug font-bold text-[var(--heading)] transition-colors duration-200 group-hover:text-brand-red sm:text-2xl xl:text-[28px]">
                {localized(leadArticle, locale).title}
              </h2>
              {localized(leadArticle, locale).excerpt && (
                <p className="line-clamp-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {localized(leadArticle, locale).excerpt}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--divider)] pt-3.5 text-xs text-muted">
              <span className="font-semibold text-[var(--text)]">
                {localized(leadArticle, locale).authorName}
              </span>
              <span className="inline-flex items-center gap-2">
                <span>
                  {formatPublishedDate(leadArticle.publishedAt, locale)} ·{" "}
                  {formatReadTime(leadArticle.readTimeMinutes, locale)}
                </span>
                <span className="font-heading font-bold text-brand-red transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transform-none">
                  {locale === "hi" ? "पढ़ें →" : "Read →"}
                </span>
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

      {/* Load More Pagination + Crawlable Page Links */}
      {(hasMore || totalPages > 1) && (
        <div className="space-y-4 pt-4">
          {hasMore && (
            <div className="flex justify-center">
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
          {totalPages > 1 && (
            <nav
              aria-label={locale === "hi" ? "पृष्ठ नेविगेशन" : "Archive pagination"}
              className="flex flex-wrap items-center justify-center gap-1.5"
            >
              {currentPage > 1 && (
                <Link
                  href={buildPageHref(currentPage - 1)}
                  rel="prev"
                  prefetch={false}
                  className="inline-flex min-h-9 items-center rounded-pill border border-border bg-surface px-3 py-1 font-heading text-xs font-bold text-text transition-colors hover:border-brand-blue hover:text-brand-blue"
                >
                  {locale === "hi" ? "← पिछला" : "← Prev"}
                </Link>
              )}
              {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                .map((p) => (
                  <Link
                    key={p}
                    href={buildPageHref(p)}
                    prefetch={false}
                    aria-current={p === currentPage ? "page" : undefined}
                    className={cn(
                      "inline-flex h-9 min-w-9 items-center justify-center rounded-pill border px-2.5 font-heading text-xs font-bold transition-colors",
                      p === currentPage
                        ? "border-brand-blue bg-brand-blue text-on-brand"
                        : "border-border bg-surface text-text hover:border-brand-blue hover:text-brand-blue"
                    )}
                  >
                    {p}
                  </Link>
                ))}
              {currentPage < totalPages && (
                <Link
                  href={buildPageHref(currentPage + 1)}
                  rel="next"
                  prefetch={false}
                  className="inline-flex min-h-9 items-center rounded-pill border border-border bg-surface px-3 py-1 font-heading text-xs font-bold text-text transition-colors hover:border-brand-blue hover:text-brand-blue"
                >
                  {locale === "hi" ? "अगला →" : "Next →"}
                </Link>
              )}
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
