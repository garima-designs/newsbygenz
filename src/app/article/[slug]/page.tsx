import type { Metadata } from "next";
import { notFound } from "next/navigation";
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

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const article = await articlesRepository.getBySlug(slug);

  if (!article) {
    notFound();
  }

  return <ArticlePageView article={article} />;
}
