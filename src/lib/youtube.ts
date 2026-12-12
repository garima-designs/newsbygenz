import { parseEmbedInput } from "@/lib/embeds";

const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

/**
 * Extracts a canonical 11-character YouTube video ID from a full URL
 * (watch, Shorts, youtu.be, embed, live) or a raw 11-character video ID.
 */
export function extractYouTubeVideoId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  if (YOUTUBE_VIDEO_ID_PATTERN.test(trimmed)) {
    return trimmed;
  }

  const parsed = parseEmbedInput(trimmed);
  if (parsed?.provider === "youtube" && YOUTUBE_VIDEO_ID_PATTERN.test(parsed.id)) {
    return parsed.id;
  }

  return null;
}

/**
 * Builds the canonical static high-quality thumbnail URL directly from a YouTube video ID
 * without external API calls or API keys.
 */
export function buildYouTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;
}

/**
 * Normalizes either a full YouTube URL or an 11-character video ID into a canonical
 * watch URL and static YouTube thumbnail URL.
 */
export function normalizeYouTubeVideoInput(rawInput: string): {
  videoId: string | null;
  url: string;
  thumbnailUrl: string;
} {
  const trimmed = rawInput.trim();
  const videoId = extractYouTubeVideoId(trimmed);
  if (!videoId) {
    return { videoId: null, url: trimmed, thumbnailUrl: "" };
  }

  const url = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://www.youtube.com/watch?v=${videoId}`;

  return {
    videoId,
    url,
    thumbnailUrl: buildYouTubeThumbnailUrl(videoId),
  };
}
