import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { articlesRepository } from "@/services/articles.repository";
import { ArticleCarouselSection } from "./ArticleCarouselSection";

interface LatestNewsSectionProps {
  id?: string;
  title?: string;
  subtitle?: string;
  limit?: number;
  tone?: "base" | "elevated";
}

export async function LatestNewsSection({
  id = "latest",
  title,
  subtitle,
  limit = 8,
  tone = "base",
}: LatestNewsSectionProps) {
  const [articles, locale] = await Promise.all([
    articlesRepository.getLatest(limit),
    getRequestLocale(),
  ]);
  const messages = getMessages(locale);

  return (
    <ArticleCarouselSection
      id={id}
      title={messages.sections.latest.title || title || "Latest News"}
      subtitle={messages.sections.latest.subtitle || subtitle || ""}
      articles={articles}
      pillMode="category"
      pillVariant="white-blue"
      tone={tone}
    />
  );
}
