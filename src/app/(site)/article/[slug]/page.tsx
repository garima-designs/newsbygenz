import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { ArticlePageView } from "@/features/articles/ArticlePageView";
import { buildSafeArticleHtmlAndToc } from "@/features/articles/articleHtml.utils";
import { getRequestLocale } from "@/i18n/server";
import { getCloudinaryOgUrl } from "@/lib/cloudinary";
import { slugify } from "@/lib/editorial";
import { SITE_CONFIG } from "@/lib/site.config";
import { canAccessArticle, getAuthenticatedUser } from "@/server/auth/guards";
import {
  getCachedActiveCategories,
  getCachedAdjacentCategoryArticles,
  getCachedArticleBySlug,
  getCachedAuthorProfile,
  getCachedCategoryArticles,
  getCachedRelatedArticles,
  getCachedSiteSettings,
  getCachedTrendingArticles,
  getUncachedArticleForPreview,
} from "@/services/cachedContent";

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ preview?: string; lang?: string }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: ArticlePageProps): Promise<Metadata> {
  const [{ slug }, resolvedSearch, siteLocale, siteSettings] = await Promise.all([
    params,
    searchParams ? searchParams : Promise.resolve<{ preview?: string; lang?: string }>({}),
    getRequestLocale().catch(() => "en" as const),
    getCachedSiteSettings().catch(() => null),
  ]);
  const article = await getCachedArticleBySlug(slug);

  if (!article) {
    return { title: "Article Not Found" };
  }

  const baseUrl = `${SITE_CONFIG.url}/article/${article.slug}`;
  const enT = article.translations?.en;
  const hiT = article.translations?.hi;
  const hasEn = Boolean(
    article.title?.trim() && (article.bodyHtml || article.body.join("")).trim()
  );
  const hasHi = Boolean(
    (hiT?.title || article.titleHi)?.trim() && (hiT?.body || article.bodyHi)?.trim()
  );

  const requestedLang =
    resolvedSearch?.lang === "hi" ? "hi" : resolvedSearch?.lang === "en" ? "en" : siteLocale;
  const activeLang: "en" | "hi" =
    requestedLang === "hi" ? (hasHi ? "hi" : "en") : hasEn ? "en" : "hi";
  const isHindiView = activeLang === "hi" && hasHi;

  const canonical = isHindiView
    ? `${baseUrl}?lang=hi`
    : article.seo?.canonicalUrl?.trim() || baseUrl;

  const ogTitle = isHindiView
    ? hiT?.seoTitle || hiT?.title || article.titleHi || article.title
    : enT?.seoTitle || article.seo?.title || article.title;
  const ogDescription = isHindiView
    ? hiT?.seoDescription || hiT?.standfirst || article.excerptHi || article.excerpt
    : enT?.seoDescription || article.seo?.description || article.excerpt;
  const rawOgImage = article.seo?.ogImage || article.heroImage.src;
  const ogImage = rawOgImage ? getCloudinaryOgUrl(rawOgImage) : "";

  const activeMeta = isHindiView ? hiT : enT;
  const isUnreviewedAuto = activeMeta?.source === "auto" && !activeMeta?.reviewed;
  const indexAutoTranslated = Boolean(siteSettings?.translation?.indexAutoTranslated);

  return {
    title: ogTitle,
    description: ogDescription,
    ...(isUnreviewedAuto && !indexAutoTranslated ? { robots: { index: false, follow: true } } : {}),
    alternates: {
      canonical,
      ...(hasEn && hasHi
        ? {
            languages: {
              "en-IN": baseUrl,
              "hi-IN": `${baseUrl}?lang=hi`,
              "x-default": baseUrl,
            },
          }
        : {}),
    },
    openGraph: {
      type: "article",
      url: canonical,
      locale: isHindiView ? "hi_IN" : "en_IN",
      alternateLocale: hasEn && hasHi ? [isHindiView ? "en_IN" : "hi_IN"] : undefined,
      title: ogTitle,
      description: ogDescription,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt || article.publishedAt,
      authors: [article.author.name],
      images: ogImage
        ? [
            {
              url: ogImage,
              alt: (isHindiView ? hiT?.coverAlt : article.heroImage.alt) || ogTitle,
            },
          ]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDescription,
      images: ogImage ? [ogImage] : undefined,
    },
  };
}

function ArticleSkeleton() {
  return (
    <Container as="section" aria-label="Loading article" className="max-w-[1220px] py-10">
      <div className="space-y-5">
        <div className="skeleton-shimmer h-5 w-48 rounded-pill bg-surface" />
        <div className="skeleton-shimmer h-12 w-5/6 rounded-thumb bg-surface" />
        <div className="skeleton-shimmer h-6 w-2/3 rounded-thumb bg-surface" />
        <div className="skeleton-shimmer aspect-video w-full rounded-card-sm bg-bg-elevated" />
        <div className="grid gap-8 pt-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-8">
            <div className="skeleton-shimmer h-4 w-full rounded-pill bg-surface" />
            <div className="skeleton-shimmer h-4 w-11/12 rounded-pill bg-surface" />
            <div className="skeleton-shimmer h-4 w-4/5 rounded-pill bg-surface" />
          </div>
          <div className="skeleton-shimmer h-64 rounded-2xl bg-surface lg:col-span-4" />
        </div>
      </div>
    </Container>
  );
}

async function ArticleLoader({ params, searchParams }: ArticlePageProps) {
  const [{ slug }, resolvedSearch, siteLocale] = await Promise.all([
    params,
    searchParams ? searchParams : Promise.resolve<{ preview?: string; lang?: string }>({}),
    getRequestLocale(),
  ]);

  const wantsPreview = resolvedSearch?.preview === "1";
  let isPreview = false;
  let article = await getCachedArticleBySlug(slug);

  if (wantsPreview) {
    await connection();
    const user = await getAuthenticatedUser().catch(() => null);
    if (user) {
      const candidate = await getUncachedArticleForPreview(slug);
      if (candidate && canAccessArticle(user, candidate.author.id || candidate.author.slug || "")) {
        article = candidate;
        isPreview = candidate.status !== "published";
      }
    }
  }

  if (!article) {
    notFound();
  }

  const authorSlug = article.author.slug || slugify(article.author.name);
  const { html: safeBodyHtml, toc } = buildSafeArticleHtmlAndToc(article.bodyHtml, article.body);
  const hiBodySource = article.translations?.hi?.body?.trim() || article.bodyHi?.trim() || "";
  const hiParsed = hiBodySource ? buildSafeArticleHtmlAndToc(hiBodySource, []) : null;

  const [relatedArticles, trendingArticles, categoryArticles, authorData, adjacent, activeCats] =
    await Promise.all([
      getCachedRelatedArticles(article, 6, siteLocale),
      getCachedTrendingArticles(5, siteLocale),
      getCachedCategoryArticles(article.category, 8, 0, siteLocale),
      getCachedAuthorProfile(authorSlug, 1, 4, siteLocale).catch(() => null),
      getCachedAdjacentCategoryArticles(article, siteLocale),
      getCachedActiveCategories(),
    ]);

  const moreInCategory = categoryArticles.filter((item) => item.slug !== article.slug);
  const moreByAuthor = (authorData?.articles ?? []).filter((item) => item.slug !== article.slug);

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.excerpt,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt || article.publishedAt,
    mainEntityOfPage: `${SITE_CONFIG.url}/article/${article.slug}`,
    image: article.heroImage.src.startsWith("http")
      ? article.heroImage.src
      : `${SITE_CONFIG.url}${article.heroImage.src}`,
    author: {
      "@type": "Person",
      name: article.author.name,
      url: `${SITE_CONFIG.url}/author/${authorSlug}`,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_CONFIG.name,
      url: SITE_CONFIG.url,
    },
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_CONFIG.url },
      {
        "@type": "ListItem",
        position: 2,
        name: article.category,
        item: `${SITE_CONFIG.url}/${article.category}`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: article.title,
        item: `${SITE_CONFIG.url}/article/${article.slug}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([articleLd, breadcrumbLd]).replace(/</g, "\\u003c"),
        }}
      />
      <ArticlePageView
        article={article}
        safeBodyHtml={safeBodyHtml}
        toc={toc}
        safeBodyHtmlHi={hiParsed?.html}
        tocHi={hiParsed?.toc}
        initialArticleLang={resolvedSearch?.lang === "hi" ? "hi" : undefined}
        relatedArticles={relatedArticles}
        trendingArticles={trendingArticles}
        moreInCategory={moreInCategory}
        moreByAuthor={moreByAuthor}
        adjacent={adjacent}
        activeCategories={activeCats}
        isPreview={isPreview}
      />
    </>
  );
}

export default function ArticlePage({ params, searchParams }: ArticlePageProps) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      <ArticleLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
