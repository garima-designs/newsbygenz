import type { Metadata } from "next";
import { Suspense } from "react";
import { PageIntroHeader } from "@/components/layout/PageIntroHeader";
import { Container } from "@/components/ui/Container";
import { ArchiveListingBlock } from "@/features/articles/ArchiveListingBlock";
import { filterArticlesForLocale } from "@/i18n/localized";
import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { buildStaticPageMetadata, resolveMetadataLocale } from "@/lib/seo";
import { getCachedLatestArticles } from "@/services/cachedContent";

interface LatestPageProps {
  searchParams?: Promise<{ page?: string; sort?: string; lang?: string }>;
}

export async function generateMetadata({ searchParams }: LatestPageProps): Promise<Metadata> {
  const resolved = searchParams ? await searchParams : {};
  const lang = resolveMetadataLocale(resolved.lang);
  const copy = getMessages(lang).sections.latest;
  return buildStaticPageMetadata({
    pathname: "/latest",
    title: copy.title,
    description: copy.pageDescription,
    lang,
  });
}

const PAGE_SIZE = 12;

async function LatestArchiveLoader({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string; sort?: string }>;
}) {
  const [query, locale] = await Promise.all([
    searchParams ? searchParams : Promise.resolve<{ page?: string; sort?: string }>({}),
    getRequestLocale(),
  ]);
  const messages = getMessages(locale);
  const page = Math.max(1, Number.parseInt(query?.page || "1", 10) || 1);
  const sort = query?.sort === "popular" ? "popular" : "latest";

  const allLatest = filterArticlesForLocale(await getCachedLatestArticles(100, locale), locale);
  const offset = (page - 1) * PAGE_SIZE;
  const initialSlice = allLatest.slice(offset, offset + PAGE_SIZE);

  return (
    <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
      <Container>
        <PageIntroHeader
          breadcrumbs={[{ label: messages.sections.latest.title }]}
          title={messages.sections.latest.title}
          description={messages.sections.latest.pageDescription}
          isHindi={locale === "hi"}
          metaRight={
            <span className="inline-flex items-center rounded-pill border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              {allLatest.length}{" "}
              {locale === "hi" ? "प्रकाशित खबरें" : allLatest.length === 1 ? "story" : "stories"}
            </span>
          }
        />

        <ArchiveListingBlock
          initialArticles={initialSlice}
          total={allLatest.length}
          pageSize={PAGE_SIZE}
          initialPage={page}
          initialSort={sort}
          showFeaturedFirst={false}
          fetchQuery={{}}
          badgeMode="category"
          emptyState={
            <div className="rounded-[24px] border border-border bg-surface p-10 text-center text-muted">
              {locale === "hi"
                ? messages.article.emptyHindiFeed
                : messages.article.emptyEnglishFeed}
            </div>
          }
        />
      </Container>
    </div>
  );
}

export default function LatestNewsPage({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string; sort?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
          <Container>
            <div className="skeleton-shimmer h-10 w-56 rounded-pill" />
            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="skeleton-shimmer h-80 rounded-[20px] border border-border"
                />
              ))}
            </div>
          </Container>
        </div>
      }
    >
      <LatestArchiveLoader searchParams={searchParams} />
    </Suspense>
  );
}
