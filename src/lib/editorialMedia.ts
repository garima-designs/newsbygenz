import type { Article } from "@/types";

export type EditorialImageTreatment = "landscape" | "portrait" | "graphic";
export type EditorialCropMode = "full" | "center-poster" | "contain";

export interface EditorialImagePresentation {
  treatment: EditorialImageTreatment;
  cropMode: EditorialCropMode;
}

interface PresentationOverrideRule {
  pattern: RegExp;
  presentation: EditorialImagePresentation;
}

/**
 * Reusable frontend presentation overrides for artwork that requires special handling
 * without introducing a DB migration or external image classification API:
 * - Baked 16:9 poster-with-blurred-flanks assets use `center-poster` to trim only the flanks.
 * - Text-heavy graphics/infographics use `graphic` (`contain`) so embedded text is never cropped
 *   or magnified behind the article headline.
 */
const ARTICLE_MEDIA_OVERRIDES: readonly PresentationOverrideRule[] = [
  {
    pattern: /avengers-doomsday/i,
    presentation: { treatment: "graphic", cropMode: "center-poster" },
  },
  {
    pattern:
      /neet-ug|nta|anant-ambani|mumbai-wedding|viral-mumbai-waitress|putin-agrees|holiday-ceasefire|nano-banana|nudification/i,
    presentation: { treatment: "graphic", cropMode: "contain" },
  },
];

export function resolveArticleImagePresentation(
  article: Pick<Article, "slug" | "heroImageStyle" | "heroImage" | "thumbnail">,
  naturalRatio?: number | null
): EditorialImagePresentation {
  const haystack = `${article.slug} ${article.heroImage?.src ?? ""} ${article.thumbnail?.src ?? ""}`;
  for (const rule of ARTICLE_MEDIA_OVERRIDES) {
    if (rule.pattern.test(haystack)) {
      return rule.presentation;
    }
  }

  if (article.heroImageStyle === "graphic") {
    return { treatment: "graphic", cropMode: "contain" };
  }

  if (typeof naturalRatio === "number" && naturalRatio > 0 && naturalRatio < 1.32) {
    return { treatment: "portrait", cropMode: "contain" };
  }

  return { treatment: "landscape", cropMode: "full" };
}
