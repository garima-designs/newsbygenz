import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Container } from "@/components/ui/Container";
import { SearchResultsView } from "@/features/search/SearchResultsView";
import { getRequestLocale } from "@/i18n/server";
import { articlesRepository } from "@/services/articles.repository";

export const metadata: Metadata = {
  title: "Search",
  description: "Search stories across Khabar By GenZ.",
};

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>;
}

async function SearchResultsLoader({ searchParams }: SearchPageProps) {
  await connection();
  const [params, locale] = await Promise.all([searchParams, getRequestLocale()]);
  const query = typeof params.q === "string" ? params.q : "";
  const articles = query.trim() ? await articlesRepository.search(query, { locale }) : [];

  return <SearchResultsView key={query} initialQuery={query} articles={articles} />;
}

export default function SearchPage({ searchParams }: SearchPageProps) {
  return (
    <Suspense
      fallback={
        <Container className="py-12">
          <div className="mx-auto max-w-5xl space-y-6">
            <div className="h-10 w-64 animate-pulse rounded-thumb bg-surface-glass" />
            <div className="h-12 w-full animate-pulse rounded-pill bg-surface-glass" />
          </div>
        </Container>
      }
    >
      <SearchResultsLoader searchParams={searchParams} />
    </Suspense>
  );
}
