import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { ArticlePageView } from "@/features/articles/ArticlePageView";
import { buildSafeArticleHtmlAndToc } from "@/features/articles/articleHtml.utils";
import { getRequestLocale } from "@/i18n/server";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import { getCloudinaryOgUrl } from "@/lib/cloudinary";
import { slugify } from "@/lib/editorial";
import { serializeJsonLd } from "@/lib/seo";
import { SITE_CONFIG } from "@/lib/site.config";
import { canAccessArticle, getAuthenticatedUser } from "@/server/auth/guards";
import {
  findRedirectSlugForPreviousSlug,
  resolveArticleInlineLinksAndBlocks,
} from "@/server/services/articleLinks.service";
import {
  getCachedActiveCategories,
  getCachedAdjacentCategoryArticles,
  getCachedArticleBySlug,
  getCachedAuthorProfile,
  getCachedCategoryArticles,
  getCachedRelatedArticles,
  getCachedSafeArticleHtmlAndToc,
  getCachedSiteSettings,
  getCachedTrendingArticles,
  getUncachedArticleForPreview,
  toArticleCardSummary,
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
  const socialTitle = isHindiView
    ? hiT?.seoOgTitle || ogTitle
    : enT?.seoOgTitle || article.seo?.ogTitle || ogTitle;
  const socialDescription = isHindiView
    ? hiT?.seoOgDescription || ogDescription
    : enT?.seoOgDescription || article.seo?.ogDescription || ogDescription;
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
      title: socialTitle,
      description: socialDescription,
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
      title: socialTitle,
      description: socialDescription,
      images: ogImage ? [ogImage] : undefined,
    },
  };
}

function ArticleSkeleton() {
  return (
    <Container as="section" aria-label="Loading article" className="pt-6 pb-16 md:pt-8">
      <div className="space-y-5">
        <div className="skeleton-shimmer h-5 w-52 rounded-pill" />
        <div className="flex gap-2">
          <div className="skeleton-shimmer h-6 w-28 rounded-pill" />
          <div className="skeleton-shimmer h-6 w-24 rounded-pill" />
        </div>
        <div className="skeleton-shimmer h-14 w-full rounded-thumb" />
        <div className="skeleton-shimmer h-14 w-4/5 rounded-thumb" />
        <div className="skeleton-shimmer h-6 w-2/3 rounded-thumb" />
        <div className="skeleton-shimmer h-14 w-full rounded-xl" />
        <div className="skeleton-shimmer aspect-video max-h-[60svh] w-full rounded-[var(--radius-showcase)] border border-border" />
        <div className="grid gap-8 pt-4 lg:grid-cols-[minmax(0,1fr)_330px] xl:grid-cols-[56px_minmax(0,1fr)_350px]">
          <div className="hidden xl:block">
            <div className="skeleton-shimmer h-64 w-12 rounded-2xl" />
          </div>
          <div className="mx-auto w-full max-w-[720px] space-y-3">
            <div className="skeleton-shimmer h-4 w-full rounded-pill" />
            <div className="skeleton-shimmer h-4 w-11/12 rounded-pill" />
            <div className="skeleton-shimmer h-4 w-4/5 rounded-pill" />
            <div className="skeleton-shimmer h-4 w-full rounded-pill" />
          </div>
          <div className="skeleton-shimmer h-80 rounded-2xl border border-border" />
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
    const redirectSlug = await findRedirectSlugForPreviousSlug(slug);
    if (redirectSlug) {
      permanentRedirect(
        resolvedSearch?.lang === "hi"
          ? `/article/${redirectSlug}?lang=hi`
          : `/article/${redirectSlug}`
      );
    }
    notFound();
  }

  const authorSlug = article.author.slug || slugify(article.author.name);
  const hiBodySource = article.translations?.hi?.body?.trim() || article.bodyHi?.trim() || "";
  const [enParsedRaw, hiParsedRaw] = await Promise.all([
    isPreview
      ? Promise.resolve(buildSafeArticleHtmlAndToc(article.bodyHtml, article.body))
      : getCachedSafeArticleHtmlAndToc(article.slug, article.bodyHtml, article.body),
    hiBodySource
      ? isPreview
        ? Promise.resolve(buildSafeArticleHtmlAndToc(hiBodySource, []))
        : getCachedSafeArticleHtmlAndToc(`${article.slug}:hi`, hiBodySource, [])
      : Promise.resolve(null),
  ]);

  const [safeBodyHtml, resolvedHiHtml] = await Promise.all([
    resolveArticleInlineLinksAndBlocks(enParsedRaw.html, "en"),
    hiParsedRaw ? resolveArticleInlineLinksAndBlocks(hiParsedRaw.html, "hi") : Promise.resolve(""),
  ]);
  const toc = enParsedRaw.toc;
  const hiParsed = hiParsedRaw ? { html: resolvedHiHtml, toc: hiParsedRaw.toc } : null;

  const articleCardSummary = toArticleCardSummary(article);
  const [relatedArticles, trendingArticles, categoryArticles, authorData, adjacent, activeCats] =
    await Promise.all([
      getCachedRelatedArticles(articleCardSummary, 6, siteLocale),
      getCachedTrendingArticles(5, siteLocale),
      getCachedCategoryArticles(article.category, 8, 0, siteLocale),
      getCachedAuthorProfile(authorSlug, 1, 4, siteLocale).catch(() => null),
      getCachedAdjacentCategoryArticles(articleCardSummary, siteLocale),
      getCachedActiveCategories(),
    ]);

  const moreInCategory = categoryArticles.filter((item) => item.slug !== article.slug);
  const moreByAuthor = (authorData?.articles ?? []).filter((item) => item.slug !== article.slug);

  const hasHi = Boolean(
    (article.translations?.hi?.title || article.titleHi)?.trim() && hiBodySource
  );
  const isHindiView =
    hasHi &&
    (resolvedSearch?.lang === "hi" || (resolvedSearch?.lang !== "en" && siteLocale === "hi"));
  const ldLocale = isHindiView ? "hi" : "en";
  const ldHeadline = isHindiView
    ? article.translations?.hi?.title || article.titleHi || article.title
    : article.title;
  const ldDescription = isHindiView
    ? article.translations?.hi?.standfirst || article.excerptHi || article.excerpt
    : article.excerpt;
  const ldCategoryName = resolveCategoryDisplayName(article.category, ldLocale, activeCats);
  const ldCanonical = isHindiView
    ? `${SITE_CONFIG.url}/article/${article.slug}?lang=hi`
    : article.seo?.canonicalUrl?.trim() || `${SITE_CONFIG.url}/article/${article.slug}`;
  const ldImage = article.heroImage.src.startsWith("http")
    ? article.heroImage.src
    : `${SITE_CONFIG.url}${article.heroImage.src}`;

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: ldHeadline,
    description: ldDescription,
    inLanguage: isHindiView ? "hi-IN" : "en-IN",
    articleSection: ldCategoryName,
    isAccessibleForFree: true,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt || article.publishedAt,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": ldCanonical,
    },
    image: [ldImage],
    author: {
      "@type": "Person",
      name: article.author.name,
      jobTitle: article.author.title?.trim() || "Correspondent",
      url: `${SITE_CONFIG.url}/author/${authorSlug}`,
    },
    publisher: {
      "@type": "NewsMediaOrganization",
      name: SITE_CONFIG.name,
      url: SITE_CONFIG.url,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_CONFIG.url}${SITE_CONFIG.brandAssets.logoHorizontal}`,
      },
    },
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: isHindiView ? "होम" : "Home",
        item: isHindiView ? `${SITE_CONFIG.url}?lang=hi` : SITE_CONFIG.url,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: ldCategoryName,
        item: isHindiView
          ? `${SITE_CONFIG.url}/${article.category}?lang=hi`
          : `${SITE_CONFIG.url}/${article.category}`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: ldHeadline,
        item: ldCanonical,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd([articleLd, breadcrumbLd]),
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
