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
    title: `${data.author.name} — Khabar By GenZ`,
    description: `Published stories by ${data.author.name} on Khabar By GenZ.`,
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
