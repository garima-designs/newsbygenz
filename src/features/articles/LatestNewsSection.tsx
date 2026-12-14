import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { getCachedLatestArticles } from "@/services/cachedContent";
import type { Article } from "@/types";
import { ArticleSection } from "./ArticleSection";

interface LatestNewsSectionProps {
  id?: string;
  title?: string;
  subtitle?: string;
  limit?: number;
  tone?: "base" | "elevated";
  prefetchedArticles?: readonly Article[];
}

export async function LatestNewsSection({
  id = "latest",
  title,
  subtitle,
  limit = 8,
  tone = "base",
  prefetchedArticles,
}: LatestNewsSectionProps) {
  const locale = await getRequestLocale();
  const articles = prefetchedArticles ?? (await getCachedLatestArticles(limit, locale));
  if (articles.length === 0) {
    return null;
  }
  const messages = getMessages(locale);

  return (
    <ArticleSection
      id={id}
      title={messages.sections.latest.title || title || "Latest News"}
      subtitle={messages.sections.latest.subtitle || subtitle || ""}
      articles={articles}
      pillMode="category"
      pillVariant="white-blue"
      tone={tone}
      actionHref="/latest"
      actionLabel={messages.sections.latest.viewAll || messages.actions.viewAll}
    />
  );
}
