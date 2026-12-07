import { Suspense } from "react";
import { ArticleCarouselSkeleton } from "@/features/articles/ArticleCarouselSkeleton";
import { CategoryArticlesSection } from "@/features/articles/CategoryArticlesSection";
import { LatestNewsSection } from "@/features/articles/LatestNewsSection";
import { HeroSection } from "@/features/hero/HeroSection";
import { HeroSkeleton } from "@/features/hero/HeroSkeleton";
import { HOME_SECTIONS, type HomeSectionConfig } from "@/features/home/sections.config";
import { OriginalsSection } from "@/features/originals/OriginalsSection";
import { OriginalsSkeleton } from "@/features/originals/OriginalsSkeleton";
import { ShowsSection } from "@/features/shows/ShowsSection";
import { ShowsSkeleton } from "@/features/shows/ShowsSkeleton";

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

export default function HomePage() {
  return <>{HOME_SECTIONS.map((section) => renderSection(section))}</>;
}
