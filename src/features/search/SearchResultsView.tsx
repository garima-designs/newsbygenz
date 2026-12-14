"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { X as ClearIcon } from "lucide-react";
import { PageIntroHeader } from "@/components/layout/PageIntroHeader";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { ArticleCard } from "@/features/articles/ArticleCard";
import type { SearchDateRange, SearchSortOrder } from "@/features/search/search.utils";
import { useLocale, useMessages } from "@/i18n/context";
import { filterArticlesForLocale } from "@/i18n/localized";
import { formatMessage } from "@/i18n/messages";
import { CATEGORIES, resolveCategoryDisplayName } from "@/lib/categories.config";
import {
  addRecentSearch,
  getRecentSearchesSnapshot,
  subscribeRecentSearches,
} from "@/lib/recentSearches";
import { cn } from "@/lib/utils";
import type { Article } from "@/types";

interface SearchResultsViewProps {
  initialQuery: string;
  articles: readonly Article[];
  total?: number;
  page?: number;
  totalPages?: number;
  activeCategory?: string;
  activeDateRange?: SearchDateRange;
  activeSort?: SearchSortOrder;
}

const ARCHIVE_GRID_CLASSES: Record<2 | 3 | 4, string> = {
  2: "grid auto-rows-fr grid-cols-1 items-stretch gap-5 sm:grid-cols-2",
  3: "grid auto-rows-fr grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid auto-rows-fr grid-cols-1 items-stretch gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-4",
};

export function SearchResultsView({
  initialQuery,
  articles: rawArticles,
  total,
  page = 1,
  totalPages = 1,
  activeCategory = "",
  activeDateRange = "any",
  activeSort = "relevance",
}: SearchResultsViewProps) {
  const router = useRouter();
  const { locale } = useLocale();
  const messages = useMessages();
  const { activeCategories, navCategories } = useSiteSettings();
  const articles = filterArticlesForLocale(rawArticles, locale);
  const [inputValue, setInputValue] = useState(initialQuery);
  const recentSearches = useSyncExternalStore(
    subscribeRecentSearches,
    getRecentSearchesSnapshot,
    () => [] as readonly string[]
  );
  const trimmedQuery = initialQuery.trim();

  useEffect(() => {
    if (trimmedQuery) {
      addRecentSearch(trimmedQuery);
    }
  }, [trimmedQuery]);

  const categoriesPool =
    navCategories && navCategories.length > 0
      ? navCategories
      : activeCategories && activeCategories.length > 0
        ? activeCategories
        : CATEGORIES;

  function buildSearchHref(overrides: {
    q?: string;
    category?: string;
    date?: SearchDateRange;
    sort?: SearchSortOrder;
    page?: number;
  }) {
    const qs = new URLSearchParams();
    const nextQ = (overrides.q !== undefined ? overrides.q : trimmedQuery).trim();
    const nextCategory = overrides.category !== undefined ? overrides.category : activeCategory;
    const nextDate = overrides.date !== undefined ? overrides.date : activeDateRange;
    const nextSort = overrides.sort !== undefined ? overrides.sort : activeSort;
    const nextPage = overrides.page !== undefined ? overrides.page : 1;

    if (nextQ) qs.set("q", nextQ);
    if (nextCategory) qs.set("category", nextCategory);
    if (nextDate && nextDate !== "any") qs.set("date", nextDate);
    if (nextSort && nextSort !== "relevance") qs.set("sort", nextSort);
    if (nextPage > 1) qs.set("page", String(nextPage));

    const str = qs.toString();
    return str ? `/search?${str}` : "/search";
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const nextQuery = inputValue.trim();
    if (nextQuery) addRecentSearch(nextQuery);
    router.push(buildSearchHref({ q: nextQuery, page: 1 }));
  }

  const resolvedTotal =
    articles.length === rawArticles.length && typeof total === "number" ? total : articles.length;

  const countLabel =
    resolvedTotal === 1
      ? formatMessage(messages.search.singleResultSummary, { query: trimmedQuery })
      : formatMessage(messages.search.resultsSummary, {
          count: resolvedTotal,
          query: trimmedQuery,
        });

  const hasActiveFilters =
    Boolean(activeCategory) || activeDateRange !== "any" || activeSort !== "relevance";

  const suggestedQueries =
    locale === "hi"
      ? ["राजनीति", "संसद", "क्रिकेट", "सरकार"]
      : ["Politics", "Parliament", "Bangladesh", "Policy"];

  return (
    <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
      <Container as="section" className="space-y-7">
        <PageIntroHeader
          breadcrumbs={[{ label: messages.search.pageTitle }]}
          title={messages.search.heading}
          description={messages.search.subtitle}
          isHindi={locale === "hi"}
        />

        <form role="search" onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
          <label htmlFor="search-page-input" className="sr-only">
            {messages.header.searchLabel}
          </label>
          <div className="relative flex-1">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              id="search-page-input"
              type="search"
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              placeholder={messages.search.placeholder}
              className="h-12 w-full rounded-pill border border-border bg-surface pr-11 pl-11 text-sm text-[var(--heading)] shadow-card focus:border-border-strong focus:outline-none dark:bg-surface-glass"
            />
            {inputValue.trim() && (
              <button
                type="button"
                onClick={() => {
                  setInputValue("");
                  if (trimmedQuery) router.push("/search");
                }}
                aria-label={locale === "hi" ? "खोज साफ़ करें" : "Clear search"}
                className="absolute top-1/2 right-3 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-muted hover:text-[var(--heading)]"
              >
                <ClearIcon className="h-4 w-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className={getPillClassName("blue", "md", "h-12 shrink-0 px-7 font-bold")}
          >
            {messages.search.submit}
          </button>
        </form>

        {/* Filters & Sort Controls (visible when querying) */}
        {trimmedQuery && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-border bg-surface p-4 shadow-card">
            <div className="flex flex-wrap items-center gap-3">
              {/* Category Filter */}
              <div className="flex items-center gap-2">
                <label htmlFor="search-filter-category" className="text-xs font-bold text-muted">
                  {messages.search.filterCategory}:
                </label>
                <select
                  id="search-filter-category"
                  value={activeCategory}
                  onChange={(e) =>
                    router.push(buildSearchHref({ category: e.target.value, page: 1 }))
                  }
                  className="h-9 rounded-pill border border-border bg-bg px-3 text-xs font-semibold text-text focus:border-brand-blue focus:outline-none"
                >
                  <option value="">{messages.search.allCategories}</option>
                  {categoriesPool.map((cat) => (
                    <option key={cat.slug} value={cat.slug}>
                      {resolveCategoryDisplayName(
                        cat.slug,
                        locale,
                        categoriesPool,
                        messages.categories
                      )}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Range Filter */}
              <div className="flex items-center gap-2">
                <label htmlFor="search-filter-date" className="text-xs font-bold text-muted">
                  {messages.search.filterDate}:
                </label>
                <select
                  id="search-filter-date"
                  value={activeDateRange}
                  onChange={(e) =>
                    router.push(
                      buildSearchHref({ date: e.target.value as SearchDateRange, page: 1 })
                    )
                  }
                  className="h-9 rounded-pill border border-border bg-bg px-3 text-xs font-semibold text-text focus:border-brand-blue focus:outline-none"
                >
                  <option value="any">{messages.search.dateAny}</option>
                  <option value="7d">{messages.search.date7d}</option>
                  <option value="30d">{messages.search.date30d}</option>
                </select>
              </div>
            </div>

            {/* Sort Selector */}
            <div className="flex items-center gap-2">
              <div
                role="group"
                aria-label={locale === "hi" ? "खोज परिणाम क्रम" : "Sort search results"}
                className="inline-flex items-center rounded-pill border border-border bg-bg p-0.5"
              >
                {(
                  [
                    ["relevance", messages.search.sortRelevance],
                    ["latest", messages.search.sortLatest],
                    ["popular", messages.search.sortPopular],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => router.push(buildSearchHref({ sort: key, page: 1 }))}
                    aria-pressed={activeSort === key}
                    className={cn(
                      "rounded-pill px-3 py-1 text-xs font-bold transition-[background-color,color] duration-200",
                      activeSort === key
                        ? "bg-[linear-gradient(180deg,#2864F5_0%,#0646DE_55%,#0037BF_100%)] text-on-brand shadow-[inset_0_1px_1px_rgba(255,255,255,0.26)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--heading)]"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {hasActiveFilters && (
                <Link
                  href={buildSearchHref({ category: "", date: "any", sort: "relevance", page: 1 })}
                  className="text-xs font-semibold text-brand-red hover:underline"
                >
                  {locale === "hi" ? "रीसेट" : "Reset"}
                </Link>
              )}
            </div>
          </div>
        )}

        {!trimmedQuery ? (
          <div className="rounded-card border border-border bg-surface p-8 text-center shadow-card">
            <p className="font-heading text-lg font-bold text-text">
              {messages.search.emptyQueryTitle}
            </p>
            <p className="text-body mt-2 text-muted">{messages.search.emptyQueryHint}</p>

            {recentSearches.length > 0 && (
              <div className="mt-6 border-t border-border pt-5">
                <p className="mb-2.5 text-xs font-bold tracking-wider text-muted uppercase">
                  {messages.search.recentSearches}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {recentSearches.map((term) => (
                    <Link
                      key={term}
                      href={`/search?q=${encodeURIComponent(term)}`}
                      className="rounded-pill border border-border bg-bg px-3.5 py-1.5 text-xs font-semibold text-text hover:border-brand-blue"
                    >
                      {term}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {suggestedQueries.map((term) => (
                <Link
                  key={term}
                  href={`/search?q=${encodeURIComponent(term)}`}
                  className={getPillClassName("glass", "sm", "min-h-9")}
                >
                  {term}
                </Link>
              ))}
            </div>
          </div>
        ) : articles.length === 0 ? (
          <div className="rounded-card border border-border bg-surface p-8 text-center shadow-card">
            <p className="font-heading text-lg font-bold text-text">
              {messages.search.noResultsTitle}
            </p>
            <p className="text-body mt-2 text-muted">{messages.search.noResultsHint}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {categoriesPool.map((cat) => (
                <Link
                  key={cat.slug}
                  href={`/${cat.slug}`}
                  className={getPillClassName("glass", "sm", "min-h-9")}
                >
                  {resolveCategoryDisplayName(
                    cat.slug,
                    locale,
                    categoriesPool,
                    messages.categories
                  )}
                </Link>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <p className="text-meta text-muted" key={locale}>
              {countLabel}
            </p>

            {articles.length === 1 ? (
              <ArticleCard
                article={articles[0]}
                layout="spotlight"
                highlightQuery={trimmedQuery}
                badgeLabel={resolveCategoryDisplayName(
                  articles[0].category,
                  locale,
                  activeCategories,
                  messages.categories
                )}
              />
            ) : (
              <div
                className={
                  articles.length === 2
                    ? ARCHIVE_GRID_CLASSES[2]
                    : articles.length === 3
                      ? ARCHIVE_GRID_CLASSES[3]
                      : ARCHIVE_GRID_CLASSES[4]
                }
              >
                {articles.map((article) => {
                  const badgeLabel = resolveCategoryDisplayName(
                    article.category,
                    locale,
                    activeCategories,
                    messages.categories
                  );

                  return (
                    <ArticleCard
                      key={article.id}
                      article={article}
                      badgeLabel={badgeLabel}
                      highlightQuery={trimmedQuery}
                      showExcerpt
                      className="w-full sm:w-full lg:w-full"
                    />
                  );
                })}
              </div>
            )}

            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-between border-t border-border pt-6 text-xs font-semibold">
                <span className="text-muted">
                  {formatMessage(messages.actions.pageOf, { page, total: totalPages })}
                </span>
                <div className="flex items-center gap-2">
                  {page > 1 && (
                    <Link
                      href={buildSearchHref({ page: page - 1 })}
                      className="rounded-pill border border-border bg-surface px-4 py-2 text-text hover:border-brand-blue"
                    >
                      {messages.actions.prev}
                    </Link>
                  )}
                  {page < totalPages && (
                    <Link
                      href={buildSearchHref({ page: page + 1 })}
                      className="rounded-pill bg-brand-blue px-4 py-2 text-on-brand hover:bg-brand-navy"
                    >
                      {messages.actions.next}
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </Container>
    </div>
  );
}
