import { sanitizeArticleHtml } from "@/server/auth/security";
import { slugify } from "@/lib/editorial";

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function paragraphsToHtml(paragraphs: readonly string[]): string {
  return paragraphs
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("\n");
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Sanitizes article HTML on the server, injects deterministic anchor IDs
 * into `h2`/`h3` headings, and returns both safe HTML and TOC entries.
 */
export function buildSafeArticleHtmlAndToc(
  rawHtml: string | undefined,
  fallbackParagraphs: readonly string[]
): { html: string; toc: TocHeading[] } {
  const sourceHtml =
    rawHtml && rawHtml.trim().length > 0 ? rawHtml : paragraphsToHtml(fallbackParagraphs);

  const sanitized = sanitizeArticleHtml(sourceHtml);
  const toc: TocHeading[] = [];
  const usedIds = new Map<string, number>();

  const htmlWithIds = sanitized.replace(
    /<(h[23])([^>]*)>([\s\S]*?)<\/\1>/gi,
    (fullMatch, tag: string, attrs: string, inner: string) => {
      const plainText = stripTags(inner);
      if (!plainText) return fullMatch;

      const baseSlug = slugify(plainText) || "section";
      const count = (usedIds.get(baseSlug) ?? 0) + 1;
      usedIds.set(baseSlug, count);
      const id = count === 1 ? baseSlug : `${baseSlug}-${count}`;

      toc.push({
        id,
        text: plainText,
        level: tag.toLowerCase() === "h3" ? 3 : 2,
      });

      const cleanedAttrs = attrs.replace(/\sid=(["']).*?\1/gi, "");
      return `<${tag}${cleanedAttrs} id="${id}">${inner}</${tag}>`;
    }
  );

  return {
    html: htmlWithIds,
    toc,
  };
}
