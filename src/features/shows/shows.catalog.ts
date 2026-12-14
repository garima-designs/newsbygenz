import { existsSync } from "node:fs";
import path from "node:path";
import type { Show } from "@/types";
import { CURATED_SHOWS, type CuratedShowDefinition } from "./shows.config";

const SHOW_POSTER_EXTENSIONS = [".webp", ".png", ".jpg", ".jpeg", ".avif"] as const;

function resolveLocalShowPoster(slug: string): string | undefined {
  for (const ext of SHOW_POSTER_EXTENSIONS) {
    const filePath = path.join(process.cwd(), "public", "images", "shows", `${slug}${ext}`);
    if (existsSync(filePath)) {
      return `/images/shows/${slug}${ext}`;
    }
  }
  return undefined;
}

function buildCuratedShow(def: CuratedShowDefinition): Show {
  const localPoster = resolveLocalShowPoster(def.slug);
  return {
    id: def.id,
    slug: def.slug,
    title: def.title,
    titleHi: def.titleHi,
    description: def.description,
    descriptionHi: def.descriptionHi,
    coverImage: localPoster ?? "",
    hasEmbeddedTitle: Boolean(localPoster),
    themeVariant: def.slug,
    gradient: def.gradient,
    order: def.order,
    link: `/shows/${def.slug}`,
    published: true,
    showOnHomepage: true,
    isSample: false,
  };
}

/**
 * Merges DB-managed shows with curated flagship show concepts.
 * Real DB entries override matching slugs, while local `/images/shows/<slug>.*`
 * posters are automatically detected without creating broken 404 image requests.
 */
export function resolvePublicShows(dbShows: readonly Show[] = []): Show[] {
  const bySlug = new Map<string, Show>();

  for (const def of CURATED_SHOWS) {
    bySlug.set(def.slug, buildCuratedShow(def));
  }

  for (const dbShow of dbShows) {
    const existing = bySlug.get(dbShow.slug);
    const localPoster = resolveLocalShowPoster(dbShow.slug);
    const mergedCover = dbShow.coverImage?.trim() || localPoster || "";
    bySlug.set(dbShow.slug, {
      ...existing,
      ...dbShow,
      coverImage: mergedCover,
      hasEmbeddedTitle: dbShow.coverImage?.trim()
        ? Boolean(dbShow.hasEmbeddedTitle)
        : Boolean(localPoster),
      link: dbShow.link?.trim() || existing?.link || `/shows/${dbShow.slug}`,
      themeVariant: existing?.themeVariant ?? "default",
    });
  }

  return Array.from(bySlug.values()).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
}

export function findCuratedShowDefinition(slug: string): CuratedShowDefinition | undefined {
  return CURATED_SHOWS.find((item) => item.slug === slug);
}

export function findPublicShowBySlug(
  slug: string,
  dbShows: readonly Show[] = []
): Show | undefined {
  return resolvePublicShows(dbShows).find((item) => item.slug === slug);
}
