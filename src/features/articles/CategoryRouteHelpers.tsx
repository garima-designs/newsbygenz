import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { CategoryPageView } from "@/features/articles/CategoryPageView";
import { getRequestLocale } from "@/i18n/server";
import { getCategoryBySlug, LEGACY_CATEGORY_REDIRECTS } from "@/lib/categories.config";
import { SITE_CONFIG } from "@/lib/site.config";
import {
  getCachedCategoryArticles,
  getCachedCategoryMeta,
  getCachedLegacyCategoryTarget,
} from "@/services/cachedContent";

const PAGE_SIZE = 12;

export function CategoryPageSkeleton() {
  return (
    <Container as="section" aria-label="Loading section" className="py-10">
      <div className="rounded-card border border-border bg-surface p-6 shadow-card md:p-10">
        <div className="skeleton-shimmer h-4 w-24 rounded-pill bg-bg" />
        <div className="skeleton-shimmer mt-3 h-10 w-56 rounded-thumb bg-bg" />
        <div className="mt-2 h-1 w-14 bg-brand-red/60" />
        <div className="skeleton-shimmer mt-4 h-5 w-2/3 rounded-pill bg-bg" />
      </div>
    </Container>
  );
}

export async function buildCategoryMetadata(
  slug: string,
  basePrefix: "" | "/category" = ""
): Promise<Metadata> {
  const normalized = slug.trim().toLowerCase();
  const staticRedirectTarget = LEGACY_CATEGORY_REDIRECTS[normalized];
  const effectiveSlug = staticRedirectTarget ?? normalized;
  const fallback = getCategoryBySlug(effectiveSlug);
  const category = await getCachedCategoryMeta(effectiveSlug, fallback);

  if (!category) {
    return { title: "Section Not Found" };
  }

  const pageUrl = `${SITE_CONFIG.url}${basePrefix}/${category.slug}`;
  return {
    title: category.label,
    description: category.description,
    alternates: {
      canonical: pageUrl,
      languages: {
        "en-IN": pageUrl,
        "hi-IN": `${pageUrl}?lang=hi`,
        "x-default": pageUrl,
      },
    },
  };
}

export async function CategoryRouteLoader({
  rawSlug,
  searchParams,
  basePrefix = "",
}: {
  rawSlug: string;
  searchParams?: Promise<{ page?: string; tag?: string; sort?: string }>;
  basePrefix?: "" | "/category";
}) {
  const slug = rawSlug.trim().toLowerCase();
  const staticRedirect = LEGACY_CATEGORY_REDIRECTS[slug];
  if (staticRedirect) {
    permanentRedirect(`${basePrefix}/${staticRedirect}`);
  }

  const [query, locale, fallbackMeta] = await Promise.all([
    searchParams ? searchParams : Promise.resolve<{ page?: string; tag?: string; sort?: string }>({}),
    getRequestLocale(),
    getCachedCategoryMeta(slug, getCategoryBySlug(slug)),
  ]);

  const category = fallbackMeta;
  if (!category) {
    const dbRedirectTarget = await getCachedLegacyCategoryTarget(slug);
    if (dbRedirectTarget) {
      permanentRedirect(`${basePrefix}/${dbRedirectTarget}`);
    }
    notFound();
  }

  const sort = query?.sort === "popular" ? "popular" : "latest";
  const allInCategory = await getCachedCategoryArticles(category.slug, 200, 0, locale, sort);
  const activeTag = query?.tag?.trim() || undefined;
  const filtered = activeTag
    ? allInCategory.filter((item) => {
        const lower = activeTag.toLowerCase();
        return (
          item.tag?.toLowerCase() === lower ||
          (item.tags ?? []).some((t) => t.toLowerCase() === lower)
        );
      })
    : allInCategory;

  const page = Math.max(1, Number.parseInt(query?.page || "1", 10) || 1);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * PAGE_SIZE;

  return (
    <CategoryPageView
      category={category}
      articles={filtered.slice(offset, offset + PAGE_SIZE)}
      total={total}
      page={safePage}
      totalPages={totalPages}
      sort={sort}
      activeTag={activeTag}
      basePath={basePrefix ? `${basePrefix}/${category.slug}` : `/${category.slug}`}
    />
  );
}
