import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { articlesRepository } from "@/services/articles.repository";
import { OriginalsCarousel } from "./OriginalsCarousel";

interface OriginalsSectionProps {
  id?: string;
  title?: string;
  subtitle?: string;
  tone?: "base" | "elevated";
}

export async function OriginalsSection({
  id = "originals",
  title,
  subtitle,
  tone = "elevated",
}: OriginalsSectionProps) {
  const [videos, locale] = await Promise.all([
    articlesRepository.getOriginals(),
    getRequestLocale(),
  ]);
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
