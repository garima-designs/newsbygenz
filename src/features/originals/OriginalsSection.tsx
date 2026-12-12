import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { getCachedOriginals } from "@/services/cachedContent";
import type { Video } from "@/types";
import { OriginalsCarousel } from "./OriginalsCarousel";

interface OriginalsSectionProps {
  id?: string;
  title?: string;
  subtitle?: string;
  tone?: "base" | "elevated";
  prefetchedVideos?: readonly Video[];
}

export async function OriginalsSection({
  id = "originals",
  title,
  subtitle,
  tone = "elevated",
  prefetchedVideos,
}: OriginalsSectionProps) {
  const [videos, locale] = await Promise.all([
    prefetchedVideos ? Promise.resolve(prefetchedVideos) : getCachedOriginals(),
    getRequestLocale(),
  ]);
  if (videos.length === 0) {
    return null;
  }
  const messages = getMessages(locale);

  return (
    <OriginalsCarousel
      id={id}
      title={messages.sections.originals.title || title || "Originals"}
      subtitle={messages.sections.originals.subtitle || subtitle || ""}
      videos={videos}
      tone={tone}
    />
  );
}
