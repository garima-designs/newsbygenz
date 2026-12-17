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
import { buildStaticPageMetadata, resolveMetadataLocale, serializeJsonLd } from "@/lib/seo";
import { SITE_CONFIG } from "@/lib/site.config";
import {
  getCachedActiveCategories,
  getCachedCategoryArticles,
  getCachedHomepageConfig,
  getCachedLatestArticles,
  getCachedOriginals,
  getCachedShows,
} from "@/services/cachedContent";

interface HomePageProps {
  searchParams?: Promise<{ lang?: string }>;
}

export async function generateMetadata({ searchParams }: HomePageProps): Promise<Metadata> {
  const resolved = searchParams ? await searchParams : {};
  const lang = resolveMetadataLocale(resolved.lang);
  const title =
    lang === "hi"
      ? "खबर बाय GenZ | तथ्यपरक खबरें और युवा पत्रकारिता"
      : `${SITE_CONFIG.name} — Fresh Facts. Real Voices. Youth-First Journalism.`;
  const description =
    lang === "hi"
      ? "राजनीति, समाज, अर्थव्यवस्था, संस्कृति और खेल पर युवाओं के लिए सटीक और गहराई भरी पत्रकारिता।"
      : SITE_CONFIG.description;

  return {
    ...buildStaticPageMetadata({
      pathname: "/",
      title,
      description,
      lang,
    }),
    title: {
      absolute: title,
    },
  };
}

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
  const sameAs = [
    SITE_CONFIG.instagramUrl,
    SITE_CONFIG.facebookUrl,
    SITE_CONFIG.xUrl,
    SITE_CONFIG.linkedinUrl,
    SITE_CONFIG.youtubeChannelUrl,
  ].filter((href) => /^https?:\/\//i.test(href));

  const organizationLd = {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    "@id": `${SITE_CONFIG.url}/#organization`,
    name: SITE_CONFIG.name,
    url: SITE_CONFIG.url,
    logo: {
      "@type": "ImageObject",
      url: `${SITE_CONFIG.url}${SITE_CONFIG.brandAssets.logoHorizontal}`,
    },
    ...(sameAs.length > 0 ? { sameAs } : {}),
    contactPoint: {
      "@type": "ContactPoint",
      email: SITE_CONFIG.contactEmail,
      contactType: "editorial",
      availableLanguage: ["English", "Hindi"],
    },
  };

  const websiteLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_CONFIG.url}/#website`,
    name: SITE_CONFIG.name,
    url: SITE_CONFIG.url,
    publisher: { "@id": `${SITE_CONFIG.url}/#organization` },
    inLanguage: ["en-IN", "hi-IN"],
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_CONFIG.url}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd([organizationLd, websiteLd]),
        }}
      />
      <Suspense fallback={<HeroSkeleton />}>
        <HeroBandWithTicker />
      </Suspense>
      <Suspense fallback={<div className="min-h-[420px] bg-bg" />}>
        <BelowFoldHomeContent />
      </Suspense>
    </>
  );
}
