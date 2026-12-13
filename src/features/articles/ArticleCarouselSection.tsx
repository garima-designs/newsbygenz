"use client";

import type { ArticleSectionProps } from "./ArticleSection";
import { ArticleSection } from "./ArticleSection";

interface ArticleCarouselSectionProps extends ArticleSectionProps {
  mode?: "carousel" | "grid";
}

export function ArticleCarouselSection(props: ArticleCarouselSectionProps) {
  return <ArticleSection {...props} />;
}
