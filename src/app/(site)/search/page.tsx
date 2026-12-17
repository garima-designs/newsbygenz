import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Container } from "@/components/ui/Container";
import type { SearchDateRange, SearchSortOrder } from "@/features/search/search.utils";
import { SearchResultsView } from "@/features/search/SearchResultsView";
import { getRequestLocale } from "@/i18n/server";
import { articlesRepository } from "@/services/articles.repository";

export const metadata: Metadata = {
  title: "Search",
  description: "Search stories across Khabar By GenZ.",
  robots: {
    index: false,
    follow: true,
  },
};

interface SearchPageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    date?: string;
    sort?: string;
    page?: string;
  }>;
}

const SEARCH_PAGE_SIZE = 12;

function resolveDateRange(raw?: string): SearchDateRange {
  return raw === "7d" || raw === "30d" ? raw : "any";
}

function resolveSort(raw?: string): SearchSortOrder {
  return raw === "latest" || raw === "popular" ? raw : "relevance";
}

async function SearchResultsLoader({ searchParams }: SearchPageProps) {
  await connection();
  const [params, locale] = await Promise.all([searchParams, getRequestLocale()]);
  const query = typeof params.q === "string" ? params.q : "";
  const category = typeof params.category === "string" ? params.category.trim().toLowerCase() : "";
  const dateRange = resolveDateRange(params.date);
  const sort = resolveSort(params.sort);
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);

  const allMatches = query.trim()
    ? await articlesRepository.search(query, {
        locale,
        category: category || undefined,
        dateRange,
        sort,
      })
    : [];

  const total = allMatches.length;
  const totalPages = Math.max(1, Math.ceil(total / SEARCH_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * SEARCH_PAGE_SIZE;

  return (
    <SearchResultsView
      key={`${query}|${category}|${dateRange}|${sort}|${safePage}`}
      initialQuery={query}
      articles={allMatches.slice(offset, offset + SEARCH_PAGE_SIZE)}
      total={total}
      page={safePage}
      totalPages={totalPages}
      activeCategory={category}
      activeDateRange={dateRange}
      activeSort={sort}
    />
  );
}

export default function SearchPage({ searchParams }: SearchPageProps) {
  return (
    <Suspense
      fallback={
        <Container className="pt-6 pb-16 md:pt-8">
          <div className="space-y-6">
            <div className="skeleton-shimmer h-10 w-64 rounded-thumb" />
            <div className="skeleton-shimmer h-12 w-full rounded-pill" />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((slot) => (
                <div
                  key={slot}
                  className="skeleton-shimmer h-80 rounded-card border border-border"
                />
              ))}
            </div>
          </div>
        </Container>
      }
    >
      <SearchResultsLoader searchParams={searchParams} />
    </Suspense>
  );
}
