"use client";

import Link from "next/link";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { HomeIcon } from "@/components/ui/HomeIcon";
import { getPillClassName } from "@/components/ui/Pill";
import { SafeImage } from "@/components/ui/SafeImage";
import { useLocale, useMessages } from "@/i18n/context";
import { filterArticlesForLocale, localized } from "@/i18n/localized";
import { formatMessage } from "@/i18n/messages";
import { CATEGORIES, resolveCategoryDisplayName } from "@/lib/categories.config";
import { resolveTagDisplayName } from "@/lib/hindiGlossary";
import { formatPublishedDate, formatReadTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Article, CategoryConfig } from "@/types";
import { ArticleCard } from "./ArticleCard";

interface CategoryPageViewProps {
  category: CategoryConfig;
  articles: Article[];
  total: number;
  page: number;
  totalPages: number;
  activeTag?: string;
  basePath?: string;
  tagHiMap?: Readonly<Record<string, string>>;
}

export function CategoryPageView({
  category,
  articles: rawArticles,
  total,
  page,
  totalPages,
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
  const leadArticle = page === 1 && !activeTag ? articles[0] : undefined;
  const gridArticles = leadArticle ? articles.slice(1) : articles;
  const effectiveBasePath = basePath || `/${category.slug}`;

  function pageHref(targetPage: number) {
    const qs = new URLSearchParams();
    if (activeTag) qs.set("tag", activeTag);
    if (targetPage > 1) qs.set("page", String(targetPage));
    const q = qs.toString();
    return q ? `${effectiveBasePath}?${q}` : effectiveBasePath;
  }

  return (
    <div className="bg-bg pb-16 text-text">
      <Container as="section" className="pt-8 md:pt-10">
        <Breadcrumbs items={[{ label }]} />

        {/* Section Hero Header */}
        <div className="mt-5 rounded-card border border-border bg-surface p-6 shadow-card md:p-9 dark:bg-surface-glass dark:shadow-glass">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-meta font-bold tracking-wider text-brand-red uppercase">
              {messages.article.categoryBadge}
            </span>
            <span className="text-xs font-semibold text-muted">
              {displayedTotal}{" "}
              {locale === "hi" ? "प्रकाशित खबरें" : displayedTotal === 1 ? "story" : "stories"}
            </span>
          </div>
          <h1 className="mt-2 font-display text-[36px] leading-tight text-text sm:text-[46px]">
            {label}
          </h1>
          <div className="mt-2 h-[4px] w-16 rounded-full bg-brand-red" />
          <p className="text-body mt-4 max-w-2xl text-muted">{description}</p>

          {/* Sub-topic Filter Chips */}
          {category.subTopics && category.subTopics.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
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

        {/* Lead Story Highlight */}
        {leadArticle && (
          <Link
            href={`/article/${leadArticle.slug}`}
            className="group mt-8 grid overflow-hidden rounded-card border border-border bg-surface shadow-card transition-shadow hover:shadow-glass lg:grid-cols-12"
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
                  <span className={getPillClassName("red", "sm")}>
                    {localized(leadArticle, locale).tag || label}
                  </span>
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

        {/* Articles Grid or Polished Empty State */}
        {gridArticles.length === 0 && !leadArticle ? (
          <div className="mt-8 rounded-card border border-border bg-surface p-8 text-center shadow-card md:p-12 dark:bg-surface-glass dark:shadow-glass">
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
        ) : (
          <div className="mt-8 grid auto-rows-fr grid-cols-1 items-stretch gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-4">
            {gridArticles.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                badgeLabel={localized(article, locale).tag || label}
                pillVariant="white-blue"
                className="w-full sm:w-full lg:w-full xl:w-full"
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-10 flex items-center justify-between border-t border-border pt-6 text-xs font-semibold">
            <span className="text-muted">
              {formatMessage(messages.actions.pageOf, { page, total: totalPages })}
            </span>
            <div className="flex items-center gap-2">
              {page > 1 ? (
                <Link
                  href={pageHref(page - 1)}
                  className="rounded-pill border border-border bg-surface px-4 py-2 text-text hover:border-brand-blue"
                >
                  {messages.actions.prev}
                </Link>
              ) : (
                <span className="rounded-pill border border-border bg-surface/50 px-4 py-2 text-muted opacity-50">
                  {messages.actions.prev}
                </span>
              )}
              {page < totalPages ? (
                <Link
                  href={pageHref(page + 1)}
                  className="rounded-pill bg-brand-blue px-4 py-2 text-on-brand hover:bg-brand-navy"
                >
                  {messages.actions.next}
                </Link>
              ) : (
                <span className="rounded-pill border border-border bg-surface/50 px-4 py-2 text-muted opacity-50">
                  {messages.actions.next}
                </span>
              )}
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}
