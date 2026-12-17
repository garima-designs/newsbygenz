import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { ArticleCard } from "@/features/articles/ArticleCard";
import { ShowCard } from "@/features/shows/ShowCard";
import { notFound } from "next/navigation";
import {
  findCuratedShowDefinition,
  findPublicShowBySlug,
  resolvePublicShows,
} from "@/features/shows/shows.catalog";
import { filterArticlesForLocale, localized } from "@/i18n/localized";
import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import { buildStaticPageMetadata, resolveMetadataLocale } from "@/lib/seo";
import {
  getCachedActiveCategories,
  getCachedCategoryArticles,
  getCachedShows,
} from "@/services/cachedContent";
import type { CategorySlug } from "@/types";

interface ShowDetailPageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ lang?: string }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: ShowDetailPageProps): Promise<Metadata> {
  const [{ slug }, query, dbShows] = await Promise.all([
    params,
    searchParams ? searchParams : Promise.resolve<{ lang?: string }>({}),
    getCachedShows(),
  ]);
  const show = findPublicShowBySlug(slug, dbShows);
  if (!show) {
    return {
      title: "Show Not Found",
      robots: { index: false, follow: false },
    };
  }
  const lang = resolveMetadataLocale(query.lang);
  const def = findCuratedShowDefinition(slug);
  const title = lang === "hi" ? show.titleHi?.trim() || show.title : show.title;
  const description =
    show.description?.trim() ||
    def?.description ||
    "Original video and editorial series on Khabar By GenZ.";

  return buildStaticPageMetadata({
    pathname: `/shows/${slug}`,
    title,
    description,
    lang,
  });
}

async function ShowDetailLoader({ params }: ShowDetailPageProps) {
  const [{ slug }, locale, dbShows, activeCategories] = await Promise.all([
    params,
    getRequestLocale(),
    getCachedShows(),
    getCachedActiveCategories(),
  ]);

  const show = findPublicShowBySlug(slug, dbShows);
  if (!show) {
    notFound();
  }

  const messages = getMessages(locale);
  const localizedShow = localized(show, locale);
  const def = findCuratedShowDefinition(slug);
  const tagline =
    locale === "hi" && def?.taglineHi ? def.taglineHi : def?.tagline || messages.shows.seriesFormat;
  const description =
    locale === "hi" && show.descriptionHi?.trim()
      ? show.descriptionHi.trim()
      : show.description?.trim() ||
        (locale === "hi" ? def?.descriptionHi : def?.description) ||
        messages.shows.subheading;

  const focusCategory = def?.categoryFocusSlug as CategorySlug | undefined;
  const relatedStories = focusCategory
    ? filterArticlesForLocale(
        await getCachedCategoryArticles(focusCategory, 4, 0, locale, "latest"),
        locale
      )
    : [];
  const otherShows = resolvePublicShows(dbShows).filter((item) => item.slug !== slug);

  const focusCategoryLabel = focusCategory
    ? resolveCategoryDisplayName(focusCategory, locale, activeCategories, messages.categories)
    : undefined;

  return (
    <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
      <Container>
        <Breadcrumbs
          items={[
            { label: messages.shows.breadcrumb, href: "/shows" },
            { label: localizedShow.title },
          ]}
        />

        <div className="mt-6 grid items-center gap-8 rounded-[28px] border border-border bg-surface p-6 shadow-card sm:p-10 lg:grid-cols-[240px_1fr] dark:bg-surface-glass dark:shadow-glass">
          <div className="mx-auto w-[210px] sm:w-[230px] lg:w-full">
            <ShowCard show={{ ...show, link: undefined }} />
          </div>

          <div className="min-w-0 space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className={getPillClassName("blue", "sm", "text-xs font-bold uppercase")}>
                {messages.shows.seriesFormat}
              </span>
              {tagline && (
                <span className="font-heading text-xs font-semibold tracking-wide text-brand-red uppercase">
                  {tagline}
                </span>
              )}
            </div>

            <SectionTitle
              as="h1"
              variant="display"
              title={localizedShow.title}
              headingClassName="text-[36px] sm:text-[48px]"
              underlineClassName="h-[5px] w-16"
            />

            <p className="max-w-2xl font-sans text-base leading-relaxed text-muted sm:text-lg">
              {description}
            </p>

            <div className="rounded-[18px] border border-border bg-surface-muted/70 p-4 text-sm text-text">
              <p className="font-heading font-bold text-text">{messages.shows.episodesHeading}</p>
              <p className="mt-1 text-muted">{messages.shows.episodesComingSoon}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {focusCategory && focusCategoryLabel && (
                <Link
                  href={`/${focusCategory}`}
                  className={getPillClassName("red", "md", "min-h-11 font-bold")}
                >
                  {focusCategoryLabel} →
                </Link>
              )}
              <Link href="/shows" className={getPillClassName("blue", "md", "min-h-11 font-bold")}>
                ← {messages.shows.backToShows}
              </Link>
            </div>
          </div>
        </div>

        {relatedStories.length > 0 && focusCategory && focusCategoryLabel && (
          <section className="mt-14 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <SectionTitle as="h2" title={focusCategoryLabel} />
              <Link
                href={`/${focusCategory}`}
                className="font-heading text-sm font-bold text-brand-red hover:underline"
              >
                {messages.actions.viewAll} →
              </Link>
            </div>
            <div className="grid auto-rows-fr grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {relatedStories.map((story) => (
                <ArticleCard
                  key={story.id}
                  article={story}
                  badgeLabel={focusCategoryLabel}
                  pillVariant="white-blue"
                />
              ))}
            </div>
          </section>
        )}

        {otherShows.length > 0 && (
          <section className="mt-14 space-y-6">
            <SectionTitle as="h2" title={messages.shows.heading} />
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {otherShows.map((item) => (
                <ShowCard key={item.id} show={item} />
              ))}
            </div>
          </section>
        )}
      </Container>
    </div>
  );
}

export default function ShowDetailPage({ params }: ShowDetailPageProps) {
  return (
    <Suspense
      fallback={
        <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
          <Container>
            <div className="skeleton-shimmer h-72 rounded-[28px] border border-border" />
          </Container>
        </div>
      }
    >
      <ShowDetailLoader params={params} />
    </Suspense>
  );
}
