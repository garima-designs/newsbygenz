import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { getCategoryBySlug } from "@/lib/categories.config";
import { formatPublishedDate, formatReadTime } from "@/lib/formatters";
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

  const categoryLabel = getCategoryBySlug(article.category)?.label ?? article.category;

  return (
    <Container as="article" className="py-10">
      <div className="mx-auto max-w-3xl space-y-5 rounded-card border border-border bg-surface p-6 shadow-card md:p-10">
        <div className="flex flex-wrap items-center gap-3">
          <Link href={`/${article.category}`} className={getPillClassName("blue", "sm")}>
            {categoryLabel}
          </Link>
          <span className="text-meta text-muted">{formatReadTime(article.readTimeMinutes)}</span>
          <span className="text-meta text-muted">{formatPublishedDate(article.publishedAt)}</span>
        </div>

        <h1 className="text-section-title text-text">{article.title}</h1>
        <p className="text-body text-muted">{article.excerpt}</p>

        <div className="space-y-4 border-t border-border pt-5">
          {article.body.map((paragraph, index) => (
            <p key={index} className="text-body text-text">
              {paragraph}
            </p>
          ))}
        </div>
      </div>
    </Container>
  );
}
