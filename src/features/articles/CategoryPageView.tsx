"use client";

import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { SafeImage } from "@/components/ui/SafeImage";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { useLocale, useMessages } from "@/i18n/context";
import { filterArticlesForLocale, hasHindiTranslation, localized } from "@/i18n/localized";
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
}

export function CategoryPageView({
  category,
  articles: rawArticles,
  total,
  page,
  totalPages,
  activeTag,
}: CategoryPageViewProps) {
  const { locale } = useLocale();
  const { settings } = useSiteSettings();
  const messages = useMessages();
  const articles = filterArticlesForLocale(
    rawArticles,
    locale,
    settings.showEnglishInHindiMode !== false
  );
  const localizedCategory = messages.categories[category.id];
  const label = localizedCategory?.label ?? category.label;
  const description = localizedCategory?.description ?? category.description;

  const leadArticle = page === 1 && !activeTag ? articles[0] : undefined;
  const gridArticles = leadArticle ? articles.slice(1) : articles;
  const leadHasHindi = leadArticle ? hasHindiTranslation(leadArticle) : false;

  function pageHref(targetPage: number) {
    const qs = new URLSearchParams();
    if (activeTag) qs.set("tag", activeTag);
    if (targetPage > 1) qs.set("page", String(targetPage));
    const q = qs.toString();
    return q ? `/${category.slug}?${q}` : `/${category.slug}`;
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
              {total} {locale === "hi" ? "प्रकाशित खबरें" : total === 1 ? "story" : "stories"}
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
                href={`/${category.slug}`}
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
                    href={`/${category.slug}?tag=${encodeURIComponent(topic)}`}
                    className={cn(
                      "rounded-pill border px-3.5 py-1 text-xs font-semibold transition-colors",
                      selected
                        ? "border-brand-red bg-brand-red text-on-brand"
                        : "border-border bg-bg text-muted hover:border-brand-blue hover:text-text"
                    )}
                  >
                    {topic}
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
                  {locale === "hi" && !leadHasHindi && (
                    <span
                      lang="en"
                      className="rounded-pill border border-border bg-bg px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-text uppercase"
                    >
                      {messages.article.englishOnlyBadge}
                    </span>
                  )}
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

        {/* Articles Grid */}
        {gridArticles.length === 0 && !leadArticle ? (
          <div className="mt-8 rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted">
            {locale === "hi" && rawArticles.length > 0
              ? messages.article.emptyHindiFeed
              : locale === "hi"
                ? "इस विषय पर अभी कोई प्रकाशित खबर नहीं है।"
                : "No published stories match this filter yet."}
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              {page > 1 ? (
                <Link
                  href={pageHref(page - 1)}
                  className="rounded-pill border border-border bg-surface px-4 py-2 text-text hover:border-brand-blue"
                >
                  Previous
                </Link>
              ) : (
                <span className="rounded-pill border border-border bg-surface/50 px-4 py-2 text-muted opacity-50">
                  Previous
                </span>
              )}
              {page < totalPages ? (
                <Link
                  href={pageHref(page + 1)}
                  className="rounded-pill bg-brand-blue px-4 py-2 text-on-brand hover:bg-brand-navy"
                >
                  Next
                </Link>
              ) : (
                <span className="rounded-pill border border-border bg-surface/50 px-4 py-2 text-muted opacity-50">
                  Next
                </span>
              )}
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}
