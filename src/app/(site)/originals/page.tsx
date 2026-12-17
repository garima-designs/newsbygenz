import type { Metadata } from "next";
import { Suspense } from "react";
import { PageIntroHeader } from "@/components/layout/PageIntroHeader";
import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { VideoCard } from "@/features/originals/VideoCard";
import { resolvePublicOriginalsCatalog } from "@/features/originals/originals.catalog";
import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { buildStaticPageMetadata, resolveMetadataLocale, serializeJsonLd } from "@/lib/seo";
import { SITE_CONFIG } from "@/lib/site.config";
import { getCachedOriginals, getCachedSiteSettings } from "@/services/cachedContent";

interface OriginalsPageProps {
  searchParams?: Promise<{ lang?: string }>;
}

export async function generateMetadata({ searchParams }: OriginalsPageProps): Promise<Metadata> {
  const resolved = searchParams ? await searchParams : {};
  const lang = resolveMetadataLocale(resolved.lang);
  const copy = getMessages(lang).originals;
  return buildStaticPageMetadata({
    pathname: "/originals",
    title: copy.metaTitle,
    description: copy.metaDescription,
    lang,
  });
}

async function OriginalsArchiveBody() {
  const [locale, dbVideos, settings] = await Promise.all([
    getRequestLocale(),
    getCachedOriginals(),
    getCachedSiteSettings(),
  ]);
  const messages = getMessages(locale);
  const catalog = resolvePublicOriginalsCatalog(dbVideos);
  const youtubeChannelUrl = settings.socialLinks.youtube?.trim() || "";
  const validYoutubeChannelUrl = /^https?:\/\//i.test(youtubeChannelUrl) ? youtubeChannelUrl : "";

  const publishedYoutubeVideos = catalog.hasPublishedYoutube
    ? catalog.videos.filter((item) => !item.isPreview && /^https?:\/\//i.test(item.youtubeUrl))
    : [];
  const videoObjectsLd = publishedYoutubeVideos.map((video) => {
    const thumb = video.thumbnail.startsWith("http")
      ? video.thumbnail
      : `${SITE_CONFIG.url}${video.thumbnail}`;
    return {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: locale === "hi" ? video.titleHi?.trim() || video.title : video.title,
      description: locale === "hi" ? video.titleHi?.trim() || video.title : video.title,
      thumbnailUrl: [thumb],
      contentUrl: video.youtubeUrl,
      embedUrl: video.youtubeUrl,
      publisher: {
        "@type": "NewsMediaOrganization",
        name: SITE_CONFIG.name,
        url: SITE_CONFIG.url,
      },
    };
  });

  return (
    <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
      {videoObjectsLd.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(videoObjectsLd),
          }}
        />
      )}
      <Container>
        <PageIntroHeader
          breadcrumbs={[{ label: messages.originals.breadcrumb }]}
          title={messages.originals.heading}
          description={messages.originals.subheading}
          isHindi={locale === "hi"}
          metaRight={
            validYoutubeChannelUrl ? (
              <a
                href={validYoutubeChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={getPillClassName(
                  "red",
                  "md",
                  "btn-shine h-11 min-h-11 gap-2 px-5 font-bold"
                )}
              >
                <span>{messages.actions.watchOnYoutube} ↗</span>
              </a>
            ) : (
              <span className="inline-flex h-10 shrink-0 items-center rounded-pill border border-border bg-surface px-4 font-heading text-xs font-semibold text-muted">
                {messages.originals.channelComingSoon}
              </span>
            )
          }
        />

        {!catalog.hasPublishedYoutube && (
          <div className="mt-6 rounded-[18px] border border-border bg-surface px-5 py-4 text-sm text-[var(--text-secondary)] shadow-card">
            <span className="mr-2 inline-flex rounded-pill bg-pill-red-bg px-2.5 py-0.5 font-heading text-[11px] font-bold text-pill-red-text uppercase">
              {messages.actions.previewBadge}
            </span>
            <span>{messages.originals.previewNotice}</span>
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {catalog.videos.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      </Container>
    </div>
  );
}

export default function OriginalsPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
          <Container>
            <div className="skeleton-shimmer h-10 w-56 rounded-pill" />
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="skeleton-shimmer aspect-[3/2] rounded-[var(--radius-showcase)] border border-border"
                />
              ))}
            </div>
          </Container>
        </div>
      }
    >
      <OriginalsArchiveBody />
    </Suspense>
  );
}
