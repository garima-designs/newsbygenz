import type { Metadata } from "next";
import { Suspense } from "react";
import { getRequestLocale } from "@/i18n/server";
import { getMessages } from "@/i18n/messages";
import { buildStaticPageMetadata, resolveMetadataLocale } from "@/lib/seo";
import { AboutBanner } from "@/features/about/AboutBanner";
import { AboutCoverageOverview } from "@/features/about/AboutCoverageOverview";
import { BeliefCards } from "@/features/about/BeliefCards";
import { ValuesGrid } from "@/features/about/ValuesGrid";
import { WhoWeAre } from "@/features/about/WhoWeAre";
import { getAboutContent, resolveAboutAssets } from "@/features/about/about.content";
import { getCachedActiveCategories } from "@/services/cachedContent";

interface AboutPageProps {
  searchParams?: Promise<{ lang?: string }>;
}

export async function generateMetadata({ searchParams }: AboutPageProps): Promise<Metadata> {
  const resolved = searchParams ? await searchParams : {};
  const lang = resolveMetadataLocale(resolved.lang);
  const copy = getMessages(lang).about;
  return buildStaticPageMetadata({
    pathname: "/about",
    title: copy.metaTitle,
    description: copy.metaDescription,
    lang,
  });
}

async function AboutPageBody() {
  const [locale, categories] = await Promise.all([getRequestLocale(), getCachedActiveCategories()]);
  const messages = getMessages(locale);
  const about = getAboutContent(locale);
  const assets = resolveAboutAssets();

  return (
    <div className="bg-about-page text-about-bento-ink">
      <AboutBanner banner={about.banner} breadcrumbLabel={about.breadcrumb} />
      <WhoWeAre whoWeAre={about.whoWeAre} assets={assets} />
      <BeliefCards cards={about.cards} ariaLabel={about.breadcrumb} assets={assets} />
      <ValuesGrid values={about.values} assets={assets} />
      <AboutCoverageOverview
        overview={about.overview}
        categories={categories}
        locale={locale}
        messages={messages}
      />
    </div>
  );
}

export default function AboutPage() {
  const fallbackAbout = getAboutContent("en");
  const assets = resolveAboutAssets();

  return (
    <Suspense
      fallback={
        <div className="bg-about-page text-about-bento-ink">
          <AboutBanner banner={fallbackAbout.banner} breadcrumbLabel={fallbackAbout.breadcrumb} />
          <WhoWeAre whoWeAre={fallbackAbout.whoWeAre} assets={assets} />
          <BeliefCards
            cards={fallbackAbout.cards}
            ariaLabel={fallbackAbout.breadcrumb}
            assets={assets}
          />
          <ValuesGrid values={fallbackAbout.values} assets={assets} />
        </div>
      }
    >
      <AboutPageBody />
    </Suspense>
  );
}
