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
  title = "Originals",
  subtitle = "In-depth videos, explainers and stories from the Khabar By GenZ team.",
  tone = "elevated",
}: OriginalsSectionProps) {
  const videos = await articlesRepository.getOriginals();

  return (
    <OriginalsCarousel id={id} title={title} subtitle={subtitle} videos={videos} tone={tone} />
  );
}
