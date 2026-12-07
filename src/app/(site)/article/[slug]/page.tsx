import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { ArticlePageView } from "@/features/articles/ArticlePageView";
import { articlesRepository } from "@/services/articles.repository";

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const latest = await articlesRepository.getLatest(100);
  return latest.map((article) => ({
    slug: article.slug,
  }));
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await articlesRepository.getBySlug(slug);

  if (!article) {
    return { title: "Article Not Found" };
  }

  return {
    title: article.title,
    description: article.excerpt,
  };
}

function ArticleSkeleton() {
  return (
    <Container as="section" aria-label="Loading article" className="py-10">
      <div className="mx-auto max-w-3xl space-y-5 rounded-card border border-border bg-surface p-6 shadow-card md:p-10">
        <div className="flex items-center gap-3">
          <div className="skeleton-shimmer h-6 w-24 rounded-pill bg-bg" />
          <div className="skeleton-shimmer h-4 w-20 rounded-pill bg-bg" />
        </div>
        <div className="skeleton-shimmer h-10 w-5/6 rounded-thumb bg-bg" />
        <div className="skeleton-shimmer h-5 w-2/3 rounded-thumb bg-bg" />
        <div className="skeleton-shimmer aspect-video w-full rounded-card-sm bg-bg-elevated" />
        <div className="space-y-3 pt-2">
          <div className="skeleton-shimmer h-4 w-full rounded-pill bg-bg" />
          <div className="skeleton-shimmer h-4 w-11/12 rounded-pill bg-bg" />
          <div className="skeleton-shimmer h-4 w-4/5 rounded-pill bg-bg" />
        </div>
      </div>
    </Container>
  );
}

async function ArticleLoader({ params }: ArticlePageProps) {
  const { slug } = await params;
  const article = await articlesRepository.getBySlug(slug);

  if (!article) {
    notFound();
  }

  return <ArticlePageView article={article} />;
}

export default function ArticlePage({ params }: ArticlePageProps) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      <ArticleLoader params={params} />
    </Suspense>
  );
}
