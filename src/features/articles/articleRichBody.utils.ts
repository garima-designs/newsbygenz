import type { EmbedProvider, EmbedRenderMode } from "@/lib/embeds";

export type ArticleBodySegment =
  | { kind: "html"; html: string }
  | {
      kind: "embed";
      provider: EmbedProvider;
      url: string;
      id: string;
      iframeSrc?: string;
      embedType: EmbedRenderMode;
      aspectRatio: "16/9" | "9/16" | "4/5" | "1/1" | "compact";
      caption?: string;
      align: "left" | "center" | "right" | "full";
      width: "sm" | "md" | "lg" | "full";
    }
  | {
      kind: "video";
      url: string;
      caption?: string;
      align: "left" | "center" | "right" | "full";
      width: "sm" | "md" | "lg" | "full";
    }
  | {
      kind: "gallery";
      layout: "carousel" | "grid";
      caption?: string;
      items: Array<{
        src: string;
        alt: string;
        caption?: string;
        width?: number;
        height?: number;
      }>;
    }
  | {
      kind: "generic-block";
      blockType: string;
      attrs: Record<string, string>;
      innerHtml: string;
    };

function decodeHtmlAttr(val: string | undefined): string {
  if (!val) return "";
  return val
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function parseAttributes(rawAttrs: string): Record<string, string> {
  const result: Record<string, string> = {};
  const attrRegex = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const key = match[1]?.toLowerCase() || "";
    const val = decodeHtmlAttr(match[2] ?? match[3] ?? "");
    if (key) result[key] = val;
  }
  return result;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function decorateInlineCaptionedImages(rawChunk: string): string {
  return rawChunk.replace(/<img\b([^>]*)>/gi, (fullImg, rawAttrs: string) => {
    const attrs = parseAttributes(rawAttrs);
    const caption = attrs["data-caption"] || "";
    const credit = attrs["data-credit"] || "";
    const align = attrs["data-align"] || "center";
    const size = attrs["data-size"] || "full";
    if (!caption && !credit) return fullImg;
    const creditHtml = credit
      ? `<span class="font-semibold">${caption ? " — " : ""}Credit: ${escapeHtml(credit)}</span>`
      : "";
    return `<figure class="kbg-inline-figure" data-align="${escapeHtml(align)}" data-size="${escapeHtml(size)}">${fullImg}<figcaption>${escapeHtml(caption)}${creditHtml}</figcaption></figure>`;
  });
}

function pushHtmlSegment(segments: ArticleBodySegment[], rawHtml: string): void {
  const trimmed = rawHtml.trim();
  if (!trimmed) return;
  segments.push({ kind: "html", html: decorateInlineCaptionedImages(trimmed) });
}

/**
 * Pure SSR-safe parser that splits sanitized HTML into prose HTML chunks and
 * structured `[data-kbg-block="..."]` elements without JSDOM or client-only DOM APIs.
 */
export function splitArticleHtmlBlocks(html: string): ArticleBodySegment[] {
  if (!html || !html.trim()) return [];

  const blockStartRegex = /<div\b([^>]*data-kbg-block=["']([^"']+)["'][^>]*)>/gi;
  const segments: ArticleBodySegment[] = [];
  let cursor = 0;

  while (cursor < html.length) {
    blockStartRegex.lastIndex = cursor;
    const match = blockStartRegex.exec(html);
    if (!match) {
      pushHtmlSegment(segments, html.slice(cursor));
      break;
    }

    const startIdx = match.index;
    const openEndIdx = startIdx + match[0].length;
    if (startIdx > cursor) {
      pushHtmlSegment(segments, html.slice(cursor, startIdx));
    }

    // Find matching closing </div> tracking nested <div> depth
    let depth = 1;
    let searchIdx = openEndIdx;
    const divTokenRegex = /<\/?div\b[^>]*>/gi;
    divTokenRegex.lastIndex = openEndIdx;
    let closeStartIdx = -1;
    let closeEndIdx = -1;

    while (depth > 0) {
      const divMatch = divTokenRegex.exec(html);
      if (!divMatch) break;
      if (divMatch[0].startsWith("</")) {
        depth -= 1;
        if (depth === 0) {
          closeStartIdx = divMatch.index;
          closeEndIdx = divMatch.index + divMatch[0].length;
          break;
        }
      } else if (!divMatch[0].endsWith("/>")) {
        depth += 1;
      }
      searchIdx = divMatch.index + divMatch[0].length;
      divTokenRegex.lastIndex = searchIdx;
    }

    if (closeEndIdx === -1) {
      // Unclosed tag fallback: emit rest as HTML
      const rest = html.slice(startIdx).trim();
      if (rest) segments.push({ kind: "html", html: rest });
      break;
    }

    const rawAttrs = match[1] || "";
    const blockType = (match[2] || "").toLowerCase();
    const attrs = parseAttributes(rawAttrs);
    const innerHtml = html.slice(openEndIdx, closeStartIdx);

    if (blockType === "embed") {
      segments.push({
        kind: "embed",
        provider: (attrs["data-provider"] as EmbedProvider) || "generic",
        url: attrs["data-url"] || "",
        id: attrs["data-id"] || "",
        iframeSrc: attrs["data-iframe-src"] || undefined,
        embedType: (attrs["data-embed-type"] as EmbedRenderMode) || "link-card",
        aspectRatio:
          (attrs["data-aspect"] as "16/9" | "9/16" | "4/5" | "1/1" | "compact") || "16/9",
        caption: attrs["data-caption"] || undefined,
        align: (attrs["data-align"] as "left" | "center" | "right" | "full") || "center",
        width: (attrs["data-width"] as "sm" | "md" | "lg" | "full") || "lg",
      });
    } else if (blockType === "video") {
      segments.push({
        kind: "video",
        url: attrs["data-url"] || "",
        caption: attrs["data-caption"] || undefined,
        align: (attrs["data-align"] as "left" | "center" | "right" | "full") || "center",
        width: (attrs["data-width"] as "sm" | "md" | "lg" | "full") || "full",
      });
    } else if (blockType === "gallery") {
      let items: Array<{
        src: string;
        alt: string;
        caption?: string;
        width?: number;
        height?: number;
      }> = [];
      try {
        const parsed = JSON.parse(attrs["data-items"] || "[]");
        if (Array.isArray(parsed)) {
          items = parsed.filter((item) => item && typeof item.src === "string");
        }
      } catch {
        items = [];
      }
      segments.push({
        kind: "gallery",
        layout: attrs["data-layout"] === "grid" ? "grid" : "carousel",
        caption: attrs["data-caption"] || undefined,
        items,
      });
    } else {
      segments.push({
        kind: "generic-block",
        blockType,
        attrs,
        innerHtml,
      });
    }

    cursor = closeEndIdx;
  }

  return segments;
}
