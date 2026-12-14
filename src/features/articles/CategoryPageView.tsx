"use client";

import Link from "next/link";
import { PageIntroHeader } from "@/components/layout/PageIntroHeader";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Container } from "@/components/ui/Container";
import { HomeIcon } from "@/components/ui/HomeIcon";
import { getPillClassName } from "@/components/ui/Pill";
import { useLocale, useMessages } from "@/i18n/context";
import { filterArticlesForLocale } from "@/i18n/localized";
import { CATEGORIES, resolveCategoryDisplayName } from "@/lib/categories.config";
import { resolveTagDisplayName } from "@/lib/hindiGlossary";
import { cn } from "@/lib/utils";
import type { Article, CategoryConfig } from "@/types";
import { ArchiveListingBlock, type ArchiveSortOption } from "./ArchiveListingBlock";

interface CategoryPageViewProps {
  category: CategoryConfig;
  articles: Article[];
  total: number;
  page: number;
  totalPages?: number;
  sort?: ArchiveSortOption;
  activeTag?: string;
  basePath?: string;
  tagHiMap?: Readonly<Record<string, string>>;
}

export function CategoryPageView({
  category,
  articles: rawArticles,
  total,
  page,
  sort = "latest",
  activeTag,
  basePath,
  tagHiMap,
}: CategoryPageViewProps) {
  const { locale } = useLocale();
  const messages = useMessages();
  const { navCategories } = useSiteSettings();
  const articles = filterArticlesForLocale(rawArticles, locale);
  const localizedCategory = messages.categories[category.id as keyof typeof messages.categories];
  const label = resolveCategoryDisplayName(category.slug, locale, [category], messages.categories);
  const description =
    locale === "hi"
      ? category.descriptionHi?.trim() || localizedCategory?.description || category.description
      : localizedCategory?.description || category.description;

  const otherSections = (
    navCategories && navCategories.length > 0 ? navCategories : CATEGORIES
  ).filter((c) => c.showInNav !== false && c.slug !== category.slug);

  const displayedTotal = articles.length === rawArticles.length ? total : articles.length;
  const effectiveBasePath = basePath || `/${category.slug}`;

  const emptyState = (
    <div className="rounded-card border border-border bg-surface p-8 text-center shadow-card md:p-12 dark:bg-surface-glass dark:shadow-glass">
      <h2 className="font-heading text-xl font-bold text-text sm:text-2xl">
        {messages.article.storiesComingSoon}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">
        {locale === "hi" ? messages.article.emptyHindiFeed : messages.article.emptyEnglishFeed}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className={getPillClassName(
            "blue",
            "md",
            "inline-flex h-11 items-center gap-2 px-6 font-bold"
          )}
        >
          <HomeIcon className="h-4 w-4 shrink-0" />
          <span>{messages.errors.goToHome}</span>
        </Link>
      </div>
      {otherSections.length > 0 && (
        <div className="mt-8 border-t border-border pt-6">
          <p className="mb-3 text-xs font-bold tracking-wider text-muted uppercase">
            {messages.article.otherSectionsHeading}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {otherSections.map((sec) => (
              <Link
                key={sec.slug}
                href={`/${sec.slug}`}
                className={getPillClassName("glass", "sm", "min-h-9")}
              >
                {resolveCategoryDisplayName(sec.slug, locale, otherSections, messages.categories)}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="bg-bg pb-16 text-text">
      <Container as="section" className="pt-6 md:pt-8">
        <PageIntroHeader
          breadcrumbs={[{ label }]}
          title={label}
          description={description}
          isHindi={locale === "hi"}
          metaRight={
            <span className="inline-flex items-center rounded-pill border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              {displayedTotal}{" "}
              {locale === "hi" ? "प्रकाशित खबरें" : displayedTotal === 1 ? "story" : "stories"}
            </span>
          }
        >
          {category.subTopics && category.subTopics.length > 0 && (
            <nav
              aria-label={locale === "hi" ? "उप-विषय फ़िल्टर" : "Subcategory filters"}
              className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap"
            >
              <Link
                href={effectiveBasePath}
                aria-current={!activeTag ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-9 shrink-0 items-center rounded-pill border px-4 py-1.5 font-heading text-xs font-bold transition-[background-color,border-color,color] duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  !activeTag
                    ? "border-transparent bg-[linear-gradient(180deg,#2864F5_0%,#0646DE_55%,#0037BF_100%)] text-on-brand shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_3px_10px_rgba(6,70,222,0.24)]"
                    : "border-border bg-surface text-[var(--text-secondary)] hover:border-border-strong hover:text-[var(--heading)]"
                )}
              >
                {locale === "hi" ? "सभी" : "All"}
              </Link>
              {(category.subTopics ?? []).map((topic) => {
                const selected = activeTag?.toLowerCase() === topic.toLowerCase();
                return (
                  <Link
                    key={topic}
                    href={`${effectiveBasePath}?tag=${encodeURIComponent(topic)}`}
                    aria-current={selected ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-9 shrink-0 items-center rounded-pill border px-4 py-1.5 font-heading text-xs font-semibold transition-[background-color,border-color,color] duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      selected
                        ? "border-transparent bg-[linear-gradient(180deg,#2864F5_0%,#0646DE_55%,#0037BF_100%)] text-on-brand shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_3px_10px_rgba(6,70,222,0.24)]"
                        : "border-border bg-surface text-[var(--text-secondary)] hover:border-border-strong hover:text-[var(--heading)]"
                    )}
                  >
                    {resolveTagDisplayName(topic, locale, tagHiMap)}
                  </Link>
                );
              })}
            </nav>
          )}
        </PageIntroHeader>

        <ArchiveListingBlock
          initialArticles={articles}
          total={displayedTotal}
          initialPage={page}
          initialSort={sort}
          showFeaturedFirst={page === 1 && !activeTag}
          fetchQuery={{
            category: category.slug,
            tag: activeTag,
          }}
          badgeMode="tag"
          defaultBadgeLabel={label}
          emptyState={emptyState}
        />
      </Container>
    </div>
  );
}
