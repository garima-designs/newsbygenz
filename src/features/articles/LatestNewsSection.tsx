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
  title = "Latest News",
  subtitle = "Top stories and fresh updates from India and around the world.",
  limit = 8,
  tone = "base",
}: LatestNewsSectionProps) {
  const articles = await articlesRepository.getLatest(limit);

  return (
    <ArticleCarouselSection
      id={id}
      title={title}
      subtitle={subtitle}
      articles={articles}
      pillMode="category"
      pillVariant="white-blue"
      tone={tone}
    />
  );
}
