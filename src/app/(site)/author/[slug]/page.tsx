import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { AuthorArchiveView } from "@/features/articles/AuthorArchiveView";
import { getRequestLocale } from "@/i18n/server";
import { buildStaticPageMetadata, resolveMetadataLocale, serializeJsonLd } from "@/lib/seo";
import { SITE_CONFIG } from "@/lib/site.config";
import { getCachedAuthorProfile } from "@/services/cachedContent";

interface AuthorPageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ page?: string; sort?: string; lang?: string }>;
}

const PAGE_SIZE = 12;

export async function generateMetadata({
  params,
  searchParams,
}: AuthorPageProps): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([
    params,
    searchParams ? searchParams : Promise.resolve<{ lang?: string }>({}),
  ]);
  const lang = resolveMetadataLocale(query.lang);
  const data = await getCachedAuthorProfile(slug, 1, 1, lang);

  if (!data) {
    return {
      title: "Author Not Found",
      robots: { index: false, follow: false },
    };
  }

  const authorName =
    lang === "hi" ? data.author.nameHi?.trim() || data.author.name : data.author.name;
  const authorBio =
    lang === "hi" ? data.author.bioHi?.trim() || data.author.bio?.trim() : data.author.bio?.trim();
  const description =
    authorBio ||
    (lang === "hi"
      ? `${SITE_CONFIG.name} पर ${authorName} की प्रकाशित रिपोर्ट्स और लेख पढ़ें।`
      : `Published stories and reporting by ${authorName} on ${SITE_CONFIG.name}.`);

  const baseMeta = buildStaticPageMetadata({
    pathname: `/author/${data.author.slug || slug}`,
    title: `${authorName} — ${SITE_CONFIG.name}`,
    description,
    lang,
  });

  const avatarUrl = data.author.avatar?.trim()
    ? data.author.avatar.startsWith("http")
      ? data.author.avatar
      : `${SITE_CONFIG.url}${data.author.avatar}`
    : undefined;

  return {
    ...baseMeta,
    ...(avatarUrl
      ? {
          openGraph: {
            ...baseMeta.openGraph,
            images: [{ url: avatarUrl, alt: authorName }],
          },
          twitter: {
            card: "summary",
            title: `${authorName} — ${SITE_CONFIG.name}`,
            description,
            images: [avatarUrl],
          },
        }
      : {}),
  };
}

async function AuthorLoader({ params, searchParams }: AuthorPageProps) {
  const [{ slug }, query, locale] = await Promise.all([
    params,
    searchParams ? searchParams : Promise.resolve<{ page?: string; sort?: string }>({}),
    getRequestLocale(),
  ]);
  const sort = query?.sort === "popular" ? "popular" : "latest";
  const page = Math.max(1, Number.parseInt(query?.page || "1", 10) || 1);
  const data = await getCachedAuthorProfile(slug, page, PAGE_SIZE, locale, sort);

  if (!data) {
    notFound();
  }

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const authorSlug = data.author.slug || slug;
  const authorUrl = `${SITE_CONFIG.url}/author/${authorSlug}`;
  const authorName =
    locale === "hi" ? data.author.nameHi?.trim() || data.author.name : data.author.name;
  const sameAs = Object.values(data.author.socials ?? {}).filter(
    (href): href is string => typeof href === "string" && /^https?:\/\//i.test(href)
  );
  const avatarUrl = data.author.avatar?.trim()
    ? data.author.avatar.startsWith("http")
      ? data.author.avatar
      : `${SITE_CONFIG.url}${data.author.avatar}`
    : undefined;

  const personLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: authorName,
    jobTitle:
      (locale === "hi" ? data.author.titleHi?.trim() : undefined) ||
      data.author.title?.trim() ||
      "Correspondent",
    description:
      (locale === "hi" ? data.author.bioHi?.trim() : undefined) ||
      data.author.bio?.trim() ||
      undefined,
    url: authorUrl,
    ...(avatarUrl ? { image: avatarUrl } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
    worksFor: {
      "@type": "NewsMediaOrganization",
      name: SITE_CONFIG.name,
      url: SITE_CONFIG.url,
    },
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: locale === "hi" ? "होम" : "Home",
        item: SITE_CONFIG.url,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: locale === "hi" ? "हमारी टीम" : "Our Team",
        item: `${SITE_CONFIG.url}/our-team`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: authorName,
        item: authorUrl,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd([personLd, breadcrumbLd]),
        }}
      />
      <AuthorArchiveView
        author={data.author}
        articles={data.articles}
        total={data.total}
        page={Math.min(page, totalPages)}
        totalPages={totalPages}
        sort={sort}
      />
    </>
  );
}

export default function AuthorPage({ params, searchParams }: AuthorPageProps) {
  return (
    <Suspense
      fallback={
        <Container className="pt-6 pb-16 md:pt-8">
          <div className="flex items-center gap-5 border-b border-[var(--divider)] pb-7">
            <div className="skeleton-shimmer h-20 w-20 rounded-full" />
            <div className="space-y-2.5">
              <div className="skeleton-shimmer h-9 w-52 rounded-thumb" />
              <div className="skeleton-shimmer h-4 w-32 rounded-pill" />
            </div>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((slot) => (
              <div key={slot} className="skeleton-shimmer h-80 rounded-card border border-border" />
            ))}
          </div>
        </Container>
      }
    >
      <AuthorLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
