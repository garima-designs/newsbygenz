import type { Metadata } from "next";
import { Suspense } from "react";
import { SITE_CONFIG } from "@/lib/site.config";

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
import { ArticleCarouselSkeleton } from "@/features/articles/ArticleCarouselSkeleton";
import { CategoryArticlesSection } from "@/features/articles/CategoryArticlesSection";
import { LatestNewsSection } from "@/features/articles/LatestNewsSection";
import { BreakingTickerBar } from "@/features/hero/BreakingTickerBar";
import { HeroSection } from "@/features/hero/HeroSection";
import { HeroSkeleton } from "@/features/hero/HeroSkeleton";
import { HOME_SECTIONS, type HomeSectionConfig } from "@/features/home/sections.config";
import { OriginalsSection } from "@/features/originals/OriginalsSection";
import { OriginalsSkeleton } from "@/features/originals/OriginalsSkeleton";
import { ShowsSection } from "@/features/shows/ShowsSection";
import { ShowsSkeleton } from "@/features/shows/ShowsSkeleton";
import { getCachedHomepageConfig } from "@/services/cachedContent";

function renderSection(section: HomeSectionConfig) {
  switch (section.type) {
    case "hero":
      return (
        <Suspense key={section.id} fallback={<HeroSkeleton />}>
          <HeroSection />
        </Suspense>
      );

    case "shows":
      return (
        <Suspense key={section.id} fallback={<ShowsSkeleton />}>
          <ShowsSection />
        </Suspense>
      );

    case "latest":
      return (
        <Suspense key={section.id} fallback={<ArticleCarouselSkeleton />}>
          <LatestNewsSection
            id={section.id}
            title={section.title}
            subtitle={section.subtitle}
            limit={section.limit}
            tone={section.tone}
          />
        </Suspense>
      );

    case "category":
      return (
        <Suspense key={section.id} fallback={<ArticleCarouselSkeleton />}>
          <CategoryArticlesSection
            id={section.id}
            category={section.category}
            title={section.title}
            subtitle={section.subtitle}
            pillVariant={section.pillVariant}
            limit={section.limit}
            viewAllHref={section.viewAllHref}
            tone={section.tone}
          />
        </Suspense>
      );

    case "originals":
      return (
        <Suspense key={section.id} fallback={<OriginalsSkeleton />}>
          <OriginalsSection
            id={section.id}
            title={section.title}
            subtitle={section.subtitle}
            tone={section.tone}
          />
        </Suspense>
      );
  }
}

async function OrderedHomeContent() {
  const config = await getCachedHomepageConfig();
  const overrides = new Map(config.sections.map((s) => [s.id, s]));

  const visibleSections = [...HOME_SECTIONS]
    .filter((section) => {
      const rule = overrides.get(section.id);
      return rule ? rule.visible !== false : true;
    })
    .sort((a, b) => {
      const orderA = overrides.get(a.id)?.order ?? HOME_SECTIONS.indexOf(a);
      const orderB = overrides.get(b.id)?.order ?? HOME_SECTIONS.indexOf(b);
      return orderA - orderB;
    });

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
      {visibleSections.map((section) => renderSection(section))}
    </>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<HeroSkeleton />}>
      <OrderedHomeContent />
    </Suspense>
  );
}
