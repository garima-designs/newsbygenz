"use client";

import { PageIntroHeader } from "@/components/layout/PageIntroHeader";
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
    <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
      <Container as="section">
        <PageIntroHeader
          breadcrumbs={[{ label: `#${displayLabel}` }]}
          title={`#${displayLabel}`}
          description={
            locale === "hi"
              ? `"${displayLabel}" विषय से जुड़ी प्रकाशित रिपोर्ट्स और विश्लेषण।`
              : `Published reporting and explainers tagged under "${displayLabel}".`
          }
          isHindi={locale === "hi"}
          metaRight={
            <span className="inline-flex items-center rounded-pill border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              {displayedTotal}{" "}
              {locale === "hi" ? "प्रकाशित खबरें" : displayedTotal === 1 ? "story" : "stories"}
            </span>
          }
        />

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
