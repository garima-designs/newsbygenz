import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { CategoryPageView } from "@/features/articles/CategoryPageView";
import { getRequestLocale } from "@/i18n/server";
import { getCategoryBySlug, LEGACY_CATEGORY_REDIRECTS } from "@/lib/categories.config";
import { buildStaticPageMetadata, resolveMetadataLocale } from "@/lib/seo";
import { SITE_CONFIG } from "@/lib/site.config";
import {
  getCachedCategoryArticles,
  getCachedCategoryMeta,
  getCachedLegacyCategoryTarget,
} from "@/services/cachedContent";

const PAGE_SIZE = 12;

export function CategoryPageSkeleton() {
  return (
    <Container as="section" aria-label="Loading section" className="pt-6 pb-16 md:pt-8">
      <div className="space-y-4 border-b border-[var(--divider)] pb-6">
        <div className="skeleton-shimmer h-5 w-44 rounded-pill" />
        <div className="skeleton-shimmer h-11 w-64 rounded-thumb" />
        <div className="h-1 w-14 rounded-full bg-brand-red/60" />
        <div className="skeleton-shimmer h-4 w-2/3 max-w-xl rounded-pill" />
        <div className="flex gap-2 pt-2">
          <div className="skeleton-shimmer h-9 w-16 rounded-pill" />
          <div className="skeleton-shimmer h-9 w-24 rounded-pill" />
          <div className="skeleton-shimmer h-9 w-24 rounded-pill" />
        </div>
      </div>
      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((slot) => (
          <div key={slot} className="skeleton-shimmer h-80 rounded-card border border-border" />
        ))}
      </div>
    </Container>
  );
}

export async function buildCategoryMetadata(slug: string, rawLang?: string): Promise<Metadata> {
  const normalized = slug.trim().toLowerCase();
  const staticRedirectTarget = LEGACY_CATEGORY_REDIRECTS[normalized];
  const effectiveSlug = staticRedirectTarget ?? normalized;
  const fallback = getCategoryBySlug(effectiveSlug);
  const category = await getCachedCategoryMeta(effectiveSlug, fallback);

  if (!category) {
    return {
      title: "Section Not Found",
      robots: { index: false, follow: false },
    };
  }

  const lang = resolveMetadataLocale(rawLang);
  const displayName = lang === "hi" ? category.labelHi?.trim() || category.label : category.label;
  const description = category.description?.trim() || `${displayName} — ${SITE_CONFIG.name}`;

  return buildStaticPageMetadata({
    pathname: `/${category.slug}`,
    title: displayName,
    description,
    lang,
  });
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
    searchParams
      ? searchParams
      : Promise.resolve<{ page?: string; tag?: string; sort?: string }>({}),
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
