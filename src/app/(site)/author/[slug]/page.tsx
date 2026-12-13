import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { AuthorArchiveView } from "@/features/articles/AuthorArchiveView";
import { getRequestLocale } from "@/i18n/server";
import { getCachedAuthorProfile } from "@/services/cachedContent";

interface AuthorPageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ page?: string; sort?: string }>;
}

const PAGE_SIZE = 12;

export async function generateMetadata({ params }: AuthorPageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCachedAuthorProfile(slug, 1, 1);

  if (!data) {
    return { title: "Author Not Found" };
  }

  return {
    title: `${data.author.name} — Author`,
    description: data.author.bio,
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

  return (
    <AuthorArchiveView
      author={data.author}
      articles={data.articles}
      total={data.total}
      page={Math.min(page, totalPages)}
      totalPages={totalPages}
      sort={sort}
    />
  );
}

export default function AuthorPage({ params, searchParams }: AuthorPageProps) {
  return (
    <Suspense
      fallback={
        <Container className="py-12">
          <div className="skeleton-shimmer h-40 rounded-card bg-surface" />
        </Container>
      }
    >
      <AuthorLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
