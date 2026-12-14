import type { Metadata } from "next";
import { Suspense } from "react";
import { CategoryArticlesSection } from "@/features/articles/CategoryArticlesSection";
import { LatestNewsSection } from "@/features/articles/LatestNewsSection";
import { BreakingTickerBar } from "@/features/hero/BreakingTickerBar";
import { HeroSection } from "@/features/hero/HeroSection";
import { HeroSkeleton } from "@/features/hero/HeroSkeleton";
import { buildHomeSectionsSequence, type DynamicHomeSection } from "@/features/home/homeSections";
import { OriginalsSection } from "@/features/originals/OriginalsSection";
import { resolvePublicOriginals } from "@/features/originals/originals.catalog";
import { ShowsSection } from "@/features/shows/ShowsSection";
import { resolvePublicShows } from "@/features/shows/shows.catalog";
import { getRequestLocale } from "@/i18n/server";
import { SITE_CONFIG } from "@/lib/site.config";
import {
  getCachedActiveCategories,
  getCachedCategoryArticles,
  getCachedHomepageConfig,
  getCachedLatestArticles,
  getCachedOriginals,
  getCachedShows,
} from "@/services/cachedContent";

export const metadata: Metadata = {
  alternates: {
    canonical: SITE_CONFIG.url,
    languages: {
      "en-IN": SITE_CONFIG.url,
      "hi-IN": `${SITE_CONFIG.url}?lang=hi`,
      "x-default": SITE_CONFIG.url,
    },
  },
};

function renderSection(section: DynamicHomeSection) {
  switch (section.type) {
    case "hero":
      return (
        <Suspense key={section.id} fallback={<HeroSkeleton />}>
          <HeroSection />
        </Suspense>
      );

    case "shows":
      return <ShowsSection key={section.id} tone={section.tone} prefetchedShows={section.shows} />;

    case "latest":
      return (
        <LatestNewsSection
          key={section.id}
          id={section.id}
          limit={8}
          tone={section.tone}
          prefetchedArticles={section.articles}
        />
      );

    case "category":
      return (
        <CategoryArticlesSection
          key={section.id}
          id={section.id}
          category={section.category.slug}
          categoryDoc={section.category}
          prefetchedArticles={section.articles}
          pillVariant={section.pillVariant}
          limit={8}
          viewAllHref={`/${section.category.slug}`}
          tone={section.tone}
        />
      );

    case "originals":
      return (
        <OriginalsSection
          key={section.id}
          id={section.id}
          tone={section.tone}
          prefetchedVideos={section.videos}
        />
      );
  }
}

async function HeroBandWithTicker() {
  const config = await getCachedHomepageConfig();
  const isHeroVisible = config.sections.find((s) => s.id === "hero")?.visible !== false;

  return (
    <>
      {config.breakingTicker.enabled && config.breakingTicker.text.trim() && (
        <BreakingTickerBar
          text={config.breakingTicker.text}
          textHi={config.breakingTicker.textHi}
          href={config.breakingTicker.href}
          expiresAt={config.breakingTicker.expiresAt}
        />
      )}
      {isHeroVisible && <HeroSection />}
    </>
  );
}

async function BelowFoldHomeContent() {
  const locale = await getRequestLocale();
  const [config, activeCategories, latestArticles, shows, videos] = await Promise.all([
    getCachedHomepageConfig(),
    getCachedActiveCategories(),
    getCachedLatestArticles(8, locale),
    getCachedShows(),
    getCachedOriginals(),
  ]);

  const categoryEntries = await Promise.all(
    activeCategories
      .filter((cat) => cat.showOnHomepage !== false)
      .map(
        async (cat) => [cat.slug, await getCachedCategoryArticles(cat.slug, 8, 0, locale)] as const
      )
  );
  const categoryArticlesBySlug = Object.fromEntries(categoryEntries);

  const visibleSections = buildHomeSectionsSequence({
    activeCategories,
    categoryArticlesBySlug,
    sectionOverrides: config.sections,
    shows: resolvePublicShows(shows),
    latestArticles,
    videos: resolvePublicOriginals(videos),
  }).filter((section) => section.type !== "hero");

  return <>{visibleSections.map((section) => renderSection(section))}</>;
}

export default function HomePage() {
  return (
    <>
      <Suspense fallback={<HeroSkeleton />}>
        <HeroBandWithTicker />
      </Suspense>
      <Suspense fallback={<div className="min-h-[420px] bg-bg" />}>
        <BelowFoldHomeContent />
      </Suspense>
    </>
  );
}
