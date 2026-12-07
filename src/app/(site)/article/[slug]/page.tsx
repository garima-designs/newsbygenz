import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { ArticlePageView } from "@/features/articles/ArticlePageView";
import { buildSafeArticleHtmlAndToc } from "@/features/articles/articleHtml.utils";
import { slugify } from "@/lib/editorial";
import { SITE_CONFIG } from "@/lib/site.config";
import { canAccessArticle, getAuthenticatedUser } from "@/server/auth/guards";
import { articlesRepository } from "@/services/articles.repository";
import {
  getCachedActiveCategories,
  getCachedAdjacentCategoryArticles,
  getCachedArticleBySlug,
  getCachedAuthorProfile,
  getCachedCategoryArticles,
  getCachedRelatedArticles,
  getCachedTrendingArticles,
  getUncachedArticleForPreview,
} from "@/services/cachedContent";

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ preview?: string }>;
}

export async function generateStaticParams() {
  const latest = await articlesRepository.getLatest(100);
  return latest.map((article) => ({
    slug: article.slug,
  }));
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getCachedArticleBySlug(slug);

  if (!article) {
    return { title: "Article Not Found" };
  }

  const canonical = `${SITE_CONFIG.url}/article/${article.slug}`;
  const ogTitle = article.seo?.title || article.title;
  const ogDescription = article.seo?.description || article.excerpt;
  const ogImage = article.seo?.ogImage || article.heroImage.src;

  return {
    title: ogTitle,
    description: ogDescription,
    alternates: { canonical },
    openGraph: {
      type: "article",
      url: canonical,
      title: ogTitle,
      description: ogDescription,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt || article.publishedAt,
      authors: [article.author.name],
      images: ogImage ? [{ url: ogImage, alt: article.heroImage.alt }] : undefined,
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
  const [{ slug }, resolvedSearch] = await Promise.all([
    params,
    searchParams ? searchParams : Promise.resolve<{ preview?: string }>({}),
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
  const hiParsed = article.bodyHi?.trim() ? buildSafeArticleHtmlAndToc(article.bodyHi, []) : null;

  const [relatedArticles, trendingArticles, categoryArticles, authorData, adjacent, activeCats] =
    await Promise.all([
      getCachedRelatedArticles(article, 6),
      getCachedTrendingArticles(5),
      getCachedCategoryArticles(article.category, 8),
      getCachedAuthorProfile(authorSlug, 1, 4).catch(() => null),
      getCachedAdjacentCategoryArticles(article),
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
