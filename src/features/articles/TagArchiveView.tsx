"use client";

import Link from "next/link";
import { Tag } from "lucide-react";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { useLocale, useMessages } from "@/i18n/context";
import { filterArticlesForLocale, localized } from "@/i18n/localized";
import { formatMessage } from "@/i18n/messages";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import type { Article } from "@/types";
import { ArticleCard } from "./ArticleCard";

export function TagArchiveView({
  tagSlug,
  displayLabel,
  articles: rawArticles,
  total,
  page,
  totalPages,
}: {
  tagSlug: string;
  displayLabel: string;
  articles: Article[];
  total: number;
  page: number;
  totalPages: number;
}) {
  const { locale } = useLocale();
  const messages = useMessages();
  const { activeCategories } = useSiteSettings();
  const articles = filterArticlesForLocale(rawArticles, locale);
  const displayedTotal = articles.length === rawArticles.length ? total : articles.length;

  return (
    <div className="bg-bg pb-16 text-text">
      <Container as="section" className="pt-8 md:pt-10">
        <Breadcrumbs items={[{ label: `#${displayLabel}` }]} />

        <div className="mt-5 rounded-card border border-border bg-surface p-6 shadow-card md:p-9">
          <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-brand-blue uppercase">
            <Tag className="h-3.5 w-3.5" />
            <span>{locale === "hi" ? "विषय संग्रह" : "Topic Archive"}</span>
          </div>
          <h1 className="mt-2 font-display text-[34px] text-text sm:text-[44px]">
            #{displayLabel}
          </h1>
          <div className="mt-2 h-[4px] w-14 rounded-full bg-brand-red" />
          <p className="mt-3 text-sm text-muted">
            {displayedTotal}{" "}
            {locale === "hi"
              ? "प्रकाशित खबरें इस टैग से जुड़ी हैं।"
              : `published ${displayedTotal === 1 ? "story" : "stories"} tagged under "${displayLabel}".`}
          </p>
        </div>

        {articles.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted">
            {locale === "hi"
              ? "इस टैग से जुड़ी कोई खबर नहीं मिली।"
              : "No published stories found for this tag yet."}
          </div>
        ) : (
          <div className="mt-8 grid auto-rows-fr grid-cols-1 items-stretch gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-4">
            {articles.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                badgeLabel={
                  resolveCategoryDisplayName(
                    article.category,
                    locale,
                    activeCategories,
                    messages.categories
                  ) ||
                  localized(article, locale).tag ||
                  ""
                }
                pillVariant="white-blue"
                className="w-full sm:w-full lg:w-full xl:w-full"
              />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-10 flex items-center justify-between border-t border-border pt-6 text-xs font-semibold">
            <span className="text-muted">
              {formatMessage(messages.actions.pageOf, { page, total: totalPages })}
            </span>
            <div className="flex items-center gap-2">
              {page > 1 && (
                <Link
                  href={`/tag/${tagSlug}?page=${page - 1}`}
                  className="rounded-pill border border-border bg-surface px-4 py-2 text-text"
                >
                  {messages.actions.prev}
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/tag/${tagSlug}?page=${page + 1}`}
                  className="rounded-pill bg-brand-blue px-4 py-2 text-on-brand"
                >
                  {messages.actions.next}
                </Link>
              )}
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}
