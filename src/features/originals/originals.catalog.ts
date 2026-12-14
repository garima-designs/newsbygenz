import type { Video } from "@/types";
import { PREVIEW_ORIGINALS } from "./originals.config";

export interface ResolvedOriginalsCatalog {
  videos: Video[];
  hasPublishedYoutube: boolean;
}

/**
 * Uses real CMS-published Originals when available, falling back cleanly
 * to clearly labeled Preview entries until official YouTube videos are added.
 */
export function resolvePublicOriginalsCatalog(
  dbVideos: readonly Video[] = []
): ResolvedOriginalsCatalog {
  if (dbVideos.length > 0) {
    return {
      videos: [...dbVideos],
      hasPublishedYoutube: dbVideos.some(
        (item) => !item.isPreview && Boolean(item.youtubeUrl?.trim())
      ),
    };
  }

  return {
    videos: [...PREVIEW_ORIGINALS],
    hasPublishedYoutube: false,
  };
}

export function resolvePublicOriginals(dbVideos: readonly Video[] = []): Video[] {
  return resolvePublicOriginalsCatalog(dbVideos).videos;
}
