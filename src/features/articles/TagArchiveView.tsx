"use client";

import { Tag } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { useLocale } from "@/i18n/context";
import { filterArticlesForLocale } from "@/i18n/localized";
import type { Article } from "@/types";
import { ArchiveListingBlock, type ArchiveSortOption } from "./ArchiveListingBlock";

export function TagArchiveView({
  tagSlug,
  displayLabel,
  articles: rawArticles,
  total,
  page,
  sort = "latest",
}: {
  tagSlug: string;
  displayLabel: string;
  articles: Article[];
  total: number;
  page: number;
  totalPages?: number;
  sort?: ArchiveSortOption;
}) {
  const { locale } = useLocale();
  const articles = filterArticlesForLocale(rawArticles, locale);
  const displayedTotal = articles.length === rawArticles.length ? total : articles.length;

  const emptyState = (
    <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted">
      {locale === "hi"
        ? "इस टैग से जुड़ी कोई खबर नहीं मिली।"
        : "No published stories found for this tag yet."}
    </div>
  );

  return (
    <div className="bg-bg pb-16 text-text">
      <Container as="section" className="pt-8 md:pt-10">
        <Breadcrumbs items={[{ label: `#${displayLabel}` }]} />

        <div className="mt-5 rounded-card border border-border bg-surface p-5 shadow-card md:p-7 dark:bg-surface-glass dark:shadow-glass">
          <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-brand-blue uppercase">
            <Tag className="h-3.5 w-3.5" />
            <span>{locale === "hi" ? "विषय संग्रह" : "Topic Archive"}</span>
          </div>
          <h1 className="mt-2 font-display text-[32px] leading-tight text-text sm:text-[42px]">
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

        <ArchiveListingBlock
          initialArticles={articles}
          total={displayedTotal}
          initialPage={page}
          initialSort={sort}
          showFeaturedFirst={page === 1}
          fetchQuery={{ tag: tagSlug }}
          badgeMode="category"
          emptyState={emptyState}
        />
      </Container>
    </div>
  );
}
