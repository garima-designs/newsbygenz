"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { ArticleCard } from "@/features/articles/ArticleCard";
import { useLocale, useMessages } from "@/i18n/context";
import { filterArticlesForLocale } from "@/i18n/localized";
import { formatMessage } from "@/i18n/messages";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import type { Article } from "@/types";

interface SearchResultsViewProps {
  initialQuery: string;
  articles: readonly Article[];
}

export function SearchResultsView({ initialQuery, articles: rawArticles }: SearchResultsViewProps) {
  const router = useRouter();
  const { locale } = useLocale();
  const messages = useMessages();
  const { activeCategories } = useSiteSettings();
  const articles = filterArticlesForLocale(rawArticles, locale);
  const [inputValue, setInputValue] = useState(initialQuery);
  const trimmedQuery = initialQuery.trim();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const nextQuery = inputValue.trim();
    router.push(nextQuery ? `/search?q=${encodeURIComponent(nextQuery)}` : "/search");
  }

  const countLabel =
    articles.length === 1
      ? formatMessage(messages.search.singleResultSummary, { query: trimmedQuery })
      : formatMessage(messages.search.resultsSummary, {
          count: articles.length,
          query: trimmedQuery,
        });

  return (
    <Container as="section" className="py-10 md:py-14">
      <div className="mx-auto max-w-5xl space-y-8">
        <Breadcrumbs items={[{ label: messages.search.pageTitle }]} />
        <div className="space-y-3">
          <h1 className="text-section-title text-text">{messages.search.heading}</h1>
          <div className="h-1 w-14 bg-brand-red" />
          <p className="text-body max-w-2xl text-muted">{messages.search.subtitle}</p>
        </div>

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
              className="h-12 w-full rounded-pill border border-border bg-surface-glass pr-4 pl-11 text-sm text-text shadow-card backdrop-blur-glass focus:border-border-strong focus:bg-surface-glass-strong"
            />
          </div>
          <button
            type="submit"
            className={getPillClassName("blue", "md", "h-12 shrink-0 px-7 font-bold")}
          >
            {messages.search.submit}
          </button>
        </form>

        {!trimmedQuery ? (
          <div className="rounded-card border border-border bg-surface p-8 text-center shadow-card">
            <p className="font-heading text-lg font-bold text-text">
              {messages.search.emptyQueryTitle}
            </p>
            <p className="text-body mt-2 text-muted">{messages.search.emptyQueryHint}</p>
          </div>
        ) : articles.length === 0 ? (
          <div className="rounded-card border border-border bg-surface p-8 text-center shadow-card">
            <p className="font-heading text-lg font-bold text-text">
              {messages.search.noResultsTitle}
            </p>
            <p className="text-body mt-2 text-muted">{messages.search.noResultsHint}</p>
          </div>
        ) : (
          <div className="space-y-6">
            <p className="text-meta text-muted" key={locale}>
              {countLabel}
            </p>
            <div className="grid auto-rows-fr grid-cols-1 items-stretch gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-4">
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
                    className="w-full sm:w-full lg:w-full"
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Container>
  );
}
