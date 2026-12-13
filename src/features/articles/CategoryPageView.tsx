"use client";

import Link from "next/link";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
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
        {locale === "hi"
          ? messages.article.emptyHindiFeed
          : messages.article.emptyEnglishFeed}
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
                {resolveCategoryDisplayName(
                  sec.slug,
                  locale,
                  otherSections,
                  messages.categories
                )}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="bg-bg pb-16 text-text">
      <Container as="section" className="pt-8 md:pt-10">
        <Breadcrumbs items={[{ label }]} />

        {/* Slim Section Header */}
        <div className="mt-5 rounded-card border border-border bg-surface p-5 shadow-card md:p-7 dark:bg-surface-glass dark:shadow-glass">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-meta font-bold tracking-wider text-brand-red uppercase">
              {messages.article.categoryBadge}
            </span>
            <span className="text-xs font-semibold text-muted">
              {displayedTotal}{" "}
              {locale === "hi" ? "प्रकाशित खबरें" : displayedTotal === 1 ? "story" : "stories"}
            </span>
          </div>
          <h1 className="mt-1.5 font-display text-[32px] leading-tight text-text sm:text-[42px]">
            {label}
          </h1>
          <div className="mt-2 h-[4px] w-14 rounded-full bg-brand-red" />
          <p className="text-body mt-3 max-w-2xl text-muted">{description}</p>

          {/* Sub-topic Filter Chips in Active Language */}
          {category.subTopics && category.subTopics.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <Link
                href={effectiveBasePath}
                className={cn(
                  "rounded-pill border px-3.5 py-1 text-xs font-bold transition-colors",
                  !activeTag
                    ? "border-brand-blue bg-brand-blue text-on-brand"
                    : "border-border bg-bg text-muted hover:border-brand-blue hover:text-text"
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
                    className={cn(
                      "rounded-pill border px-3.5 py-1 text-xs font-semibold transition-colors",
                      selected
                        ? "border-brand-red bg-brand-red text-on-brand"
                        : "border-border bg-bg text-muted hover:border-brand-blue hover:text-text"
                    )}
                  >
                    {resolveTagDisplayName(topic, locale, tagHiMap)}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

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
