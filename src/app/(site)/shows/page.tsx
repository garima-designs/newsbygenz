import type { Metadata } from "next";
import { Suspense } from "react";
import { PageIntroHeader } from "@/components/layout/PageIntroHeader";
import { Container } from "@/components/ui/Container";
import { ShowCard } from "@/features/shows/ShowCard";
import { resolvePublicShows } from "@/features/shows/shows.catalog";
import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { SITE_CONFIG } from "@/lib/site.config";
import { getCachedShows } from "@/services/cachedContent";

const enMessages = getMessages("en");

export const metadata: Metadata = {
  title: enMessages.shows.metaTitle,
  description: enMessages.shows.metaDescription,
  alternates: {
    canonical: `${SITE_CONFIG.url}/shows`,
    languages: {
      "en-IN": `${SITE_CONFIG.url}/shows`,
      "hi-IN": `${SITE_CONFIG.url}/shows?lang=hi`,
      "x-default": `${SITE_CONFIG.url}/shows`,
    },
  },
};

async function ShowsArchiveBody() {
  const [locale, dbShows] = await Promise.all([getRequestLocale(), getCachedShows()]);
  const messages = getMessages(locale);
  const shows = resolvePublicShows(dbShows);

  return (
    <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
      <Container>
        <PageIntroHeader
          breadcrumbs={[{ label: messages.shows.breadcrumb }]}
          title={messages.shows.heading}
          description={messages.shows.subheading}
          isHindi={locale === "hi"}
          metaRight={
            <span className="inline-flex items-center rounded-pill border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              {shows.length} {locale === "hi" ? "सीरीज़" : shows.length === 1 ? "series" : "series"}
            </span>
          }
        />

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {shows.map((show) => (
            <ShowCard key={show.id} show={show} showDescription />
          ))}
        </div>
      </Container>
    </div>
  );
}

export default function ShowsPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
          <Container>
            <div className="skeleton-shimmer h-10 w-48 rounded-pill" />
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-5">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="skeleton-shimmer aspect-[9/16] rounded-[var(--radius-showcase)] border border-border"
                />
              ))}
            </div>
          </Container>
        </div>
      }
    >
      <ShowsArchiveBody />
    </Suspense>
  );
}
