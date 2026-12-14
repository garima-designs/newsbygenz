"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Bookmark, Trash2 } from "lucide-react";
import { PageIntroHeader } from "@/components/layout/PageIntroHeader";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Container } from "@/components/ui/Container";
import { HomeIcon } from "@/components/ui/HomeIcon";
import { getPillClassName } from "@/components/ui/Pill";
import { useLocale, useMessages } from "@/i18n/context";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import {
  getSavedArticleIdsSnapshot,
  removeSavedArticleId,
  subscribeSavedArticleIds,
  writeSavedArticleIds,
} from "@/lib/savedArticles";
import type { Article } from "@/types";
import { ArticleCard } from "./ArticleCard";

const EMPTY_IDS: readonly string[] = [];

export function SavedArticlesView() {
  const { locale } = useLocale();
  const messages = useMessages();
  const { activeCategories } = useSiteSettings();
  const savedIds = useSyncExternalStore(
    subscribeSavedArticleIds,
    getSavedArticleIdsSnapshot,
    () => EMPTY_IDS
  );

  const [articles, setArticles] = useState<Article[]>([]);
  const [loadedForKey, setLoadedForKey] = useState<string>("");

  const idsKey = savedIds.join(",");
  const loading = Boolean(idsKey) && loadedForKey !== idsKey;
  const visibleArticles = idsKey
    ? articles.filter((a) => savedIds.includes(a.id) || savedIds.includes(a.slug))
    : [];

  useEffect(() => {
    if (!idsKey) {
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    fetch(`/api/articles?ids=${encodeURIComponent(idsKey)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: Article[] } | null) => {
        if (!cancelled) {
          if (data && Array.isArray(data.items)) {
            setArticles(data.items);
          }
          setLoadedForKey(idsKey);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadedForKey(idsKey);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [idsKey]);

  return (
    <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
      <Container as="section">
        <PageIntroHeader
          breadcrumbs={[{ label: messages.article.savedPageTitle }]}
          title={messages.article.savedPageTitle}
          description={messages.article.savedPageSubtitle}
          isHindi={locale === "hi"}
          metaRight={
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                <Bookmark className="h-3.5 w-3.5 text-brand-blue" />
                <span>
                  {savedIds.length}{" "}
                  {locale === "hi"
                    ? "सहेजे गए लेख"
                    : savedIds.length === 1
                      ? "saved story"
                      : "saved stories"}
                </span>
              </span>
              {savedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => writeSavedArticleIds([])}
                  className={getPillClassName(
                    "glass",
                    "sm",
                    "gap-1.5 font-semibold text-brand-red"
                  )}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{messages.article.clearAllSaved}</span>
                </button>
              )}
            </div>
          }
        />

        {loading && visibleArticles.length === 0 ? (
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((slot) => (
              <div key={slot} className="skeleton-shimmer h-80 rounded-card border border-border" />
            ))}
          </div>
        ) : visibleArticles.length === 0 ? (
          <div className="mt-8 rounded-card border border-border bg-surface p-8 text-center shadow-card md:p-12">
            <h2 className="font-heading text-xl font-bold text-[var(--heading)]">
              {messages.article.savedEmptyTitle}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-secondary)]">
              {messages.article.savedEmptyHint}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/"
                className={getPillClassName("blue", "md", "h-11 gap-2 px-6 font-bold")}
              >
                <HomeIcon className="h-4 w-4 shrink-0" />
                <span>{messages.errors.goToHome}</span>
              </Link>
              <Link
                href="/latest"
                className={getPillClassName("glass", "md", "h-11 px-6 font-bold")}
              >
                {messages.sections.latest.title}
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-8 grid auto-rows-fr grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {visibleArticles.map((article) => (
              <div key={article.id} className="flex h-full flex-col gap-2">
                <ArticleCard
                  article={article}
                  badgeLabel={resolveCategoryDisplayName(
                    article.category,
                    locale,
                    activeCategories,
                    messages.categories
                  )}
                  pillVariant="white-blue"
                  className="flex-1"
                />
                <button
                  type="button"
                  onClick={() => {
                    removeSavedArticleId(article.id);
                    removeSavedArticleId(article.slug);
                  }}
                  aria-label={`${messages.article.removeSaved}: ${article.title}`}
                  className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-brand-red/50 hover:text-brand-red"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{messages.article.removeSaved}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </Container>
    </div>
  );
}
