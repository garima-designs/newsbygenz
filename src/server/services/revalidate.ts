import { revalidatePath, revalidateTag } from "next/cache";
import { invalidateTagHiCache } from "@/server/repositories/mongoArticles.repository";

export function invalidateContentTags(params: {
  slug?: string;
  previousSlug?: string;
  category?: string;
  previousCategory?: string;
  tags?: string[];
  authorSlug?: string;
}) {
  invalidateTagHiCache();
  if (process.env.NODE_ENV === "test") return;

  const tagsToInvalidate = new Set<string>([
    "articles",
    "categories",
    "tags",
    "homepage",
    "sitemaps",
  ]);
  if (params.slug) tagsToInvalidate.add(`article:${params.slug}`);
  if (params.previousSlug) tagsToInvalidate.add(`article:${params.previousSlug}`);
  if (params.category) tagsToInvalidate.add(`category:${params.category}`);
  if (params.previousCategory) tagsToInvalidate.add(`category:${params.previousCategory}`);
  if (params.authorSlug) tagsToInvalidate.add(`author:${params.authorSlug}`);
  for (const tag of params.tags ?? []) {
    if (!tag) continue;
    const lower = tag.toLowerCase();
    if (lower === "shows" || lower === "originals" || lower === "settings") {
      tagsToInvalidate.add(lower);
    } else {
      tagsToInvalidate.add(`tag:${lower}`);
    }
  }

  for (const tag of tagsToInvalidate) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch {
      // Safe no-op outside active Next.js cache store
    }
  }

  const paths = [
    "/",
    "/latest",
    "/rss.xml",
    "/sitemap.xml",
    "/sitemaps/pages.xml",
    "/sitemaps/articles-en.xml",
    "/sitemaps/articles-hi.xml",
    "/sitemaps/categories.xml",
    "/sitemaps/authors.xml",
    "/sitemaps/news.xml",
  ];
  if (params.category) paths.push(`/${params.category}`);
  if (params.previousCategory && params.previousCategory !== params.category) {
    paths.push(`/${params.previousCategory}`);
  }
  if (params.slug) paths.push(`/article/${params.slug}`);
  if (params.previousSlug && params.previousSlug !== params.slug) {
    paths.push(`/article/${params.previousSlug}`);
  }
  if (params.authorSlug) paths.push(`/author/${params.authorSlug}`);
  for (const route of paths) {
    try {
      revalidatePath(route);
    } catch {
      // Safe no-op outside Next runtime
    }
  }
}
