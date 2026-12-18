import type { Locale } from "@/i18n/config";
import { SITE_CONFIG } from "@/lib/site.config";

const SAFE_EXTERNAL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);
const INTERNAL_HOSTS = new Set([
  "khabarbygenz.com",
  "www.khabarbygenz.com",
  "khabarbygenz.in",
  "www.khabarbygenz.in",
  "localhost",
  "127.0.0.1",
]);

function normalizeHost(host: string): string {
  return host.trim().toLowerCase().replace(/:\d+$/, "");
}

/**
 * Validates and normalizes an editorial hyperlink destination.
 * Rejects javascript:, vbscript:, data:, protocol-relative //, and malformed URLs.
 */
export function sanitizeLinkHref(raw: string): string | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;

  // Block control chars & protocol-relative URLs
  if (/[\u0000-\u001F\u007F]/.test(trimmed) || trimmed.startsWith("//")) {
    return null;
  }

  // Allow safe root-relative paths and in-page anchors
  if (trimmed.startsWith("/") || trimmed.startsWith("#")) {
    return trimmed;
  }

  // Explicitly block dangerous pseudo-protocols even with whitespace/case tricks
  const lowerCollapsed = trimmed.replace(/\s+/g, "").toLowerCase();
  if (
    lowerCollapsed.startsWith("javascript:") ||
    lowerCollapsed.startsWith("vbscript:") ||
    lowerCollapsed.startsWith("data:") ||
    lowerCollapsed.startsWith("file:") ||
    lowerCollapsed.startsWith("blob:")
  ) {
    return null;
  }

  // Auto-prepend https:// for bare domain entries like "example.com/path"
  const candidate =
    !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) &&
    /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(?:[/:?#].*)?$/.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;

  try {
    const parsed = new URL(candidate);
    if (!SAFE_EXTERNAL_PROTOCOLS.has(parsed.protocol.toLowerCase())) {
      return null;
    }
    if (parsed.protocol === "mailto:") {
      return parsed.pathname ? `mailto:${parsed.pathname}` : null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Extracts an article slug from either a bare slug, a relative `/article/...` path,
 * or a full Khabar By GenZ URL.
 */
export function extractArticleSlugFromUrl(input: string): string | null {
  const trimmed = (input ?? "").trim();
  if (!trimmed) return null;

  const relMatch = trimmed.match(/^\/article\/([a-z0-9-]+)(?:[/?#].*)?$/i);
  if (relMatch?.[1]) return relMatch[1].toLowerCase();

  try {
    const parsed = new URL(trimmed);
    const host = normalizeHost(parsed.host);
    let siteHost = "";
    try {
      siteHost = normalizeHost(new URL(SITE_CONFIG.url).host);
    } catch {
      siteHost = "";
    }
    if (INTERNAL_HOSTS.has(host) || (siteHost && host === siteHost)) {
      const urlMatch = parsed.pathname.match(/^\/article\/([a-z0-9-]+)\/?$/i);
      if (urlMatch?.[1]) return urlMatch[1].toLowerCase();
    }
  } catch {
    // Not a full URL
  }

  return null;
}

export function isInternalHref(href: string): boolean {
  const trimmed = (href ?? "").trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  if (trimmed.startsWith("#")) return true;
  try {
    const parsed = new URL(trimmed);
    const host = normalizeHost(parsed.host);
    const siteHost = normalizeHost(new URL(SITE_CONFIG.url).host);
    return INTERNAL_HOSTS.has(host) || host === siteHost;
  } catch {
    return false;
  }
}

export function buildLocalizedArticleHref(
  slug: string,
  locale: Locale = "en",
  options?: { hasHi?: boolean; hasEn?: boolean }
): string {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return "/";
  const base = `/article/${cleanSlug}`;
  if (locale === "hi" && options?.hasHi !== false) {
    return `${base}?lang=hi`;
  }
  return base;
}

export interface EditorialLinkRelOptions {
  isInternal: boolean;
  openInNewTab?: boolean;
  nofollow?: boolean;
  sponsored?: boolean;
  ugc?: boolean;
}

/**
 * Builds appropriate HTML `rel` attribute without indiscriminately applying `nofollow`
 * to internal or trusted editorial links.
 */
export function buildSafeLinkRel(options: EditorialLinkRelOptions): string | null {
  const tokens = new Set<string>();
  if (!options.isInternal && options.openInNewTab) {
    tokens.add("noopener");
    tokens.add("noreferrer");
  }
  if (options.nofollow) tokens.add("nofollow");
  if (options.sponsored) tokens.add("sponsored");
  if (options.ugc) tokens.add("ugc");
  return tokens.size > 0 ? Array.from(tokens).join(" ") : null;
}

export function parseLinkRelFlags(rel?: string | null): {
  nofollow: boolean;
  sponsored: boolean;
  ugc: boolean;
} {
  const tokens = new Set(
    String(rel ?? "")
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
  );
  return {
    nofollow: tokens.has("nofollow"),
    sponsored: tokens.has("sponsored"),
    ugc: tokens.has("ugc"),
  };
}

export interface ExtractedArticleRefs {
  articleIds: string[];
  articleSlugs: string[];
  internalLinkCount: number;
  externalLinkCount: number;
  alsoReadCount: number;
  headingCount: number;
  hasHeadingOrderIssue: boolean;
}

/**
 * Extracts article references and basic structural editorial signals from HTML.
 * Used by both server SSR link resolution and the editor's optional SEO checklist.
 */
export function extractEmbeddedArticleRefsFromHtml(html: string): ExtractedArticleRefs {
  const articleIds = new Set<string>();
  const articleSlugs = new Set<string>();
  let internalLinkCount = 0;
  let externalLinkCount = 0;
  let alsoReadCount = 0;

  if (!html) {
    return {
      articleIds: [],
      articleSlugs: [],
      internalLinkCount: 0,
      externalLinkCount: 0,
      alsoReadCount: 0,
      headingCount: 0,
      hasHeadingOrderIssue: false,
    };
  }

  // Scan anchor tags
  for (const match of html.matchAll(/<a\b([^>]*)>/gi)) {
    const attrs = match[1] ?? "";
    const idMatch = attrs.match(/\bdata-article-id\s*=\s*["']([^"']+)["']/i);
    const slugAttrMatch = attrs.match(/\bdata-slug\s*=\s*["']([^"']+)["']/i);
    const hrefMatch = attrs.match(/\bhref\s*=\s*["']([^"']+)["']/i);

    const href = hrefMatch?.[1] ?? "";
    if (idMatch?.[1] && /^[a-f0-9]{24}$/i.test(idMatch[1].trim())) {
      articleIds.add(idMatch[1].trim());
    }
    const slugFromHref = extractArticleSlugFromUrl(href);
    const slug = slugAttrMatch?.[1]?.trim().toLowerCase() || slugFromHref;
    if (slug) {
      articleSlugs.add(slug);
    }

    if (idMatch?.[1] || isInternalHref(href)) {
      internalLinkCount += 1;
    } else if (/^https?:\/\//i.test(href)) {
      externalLinkCount += 1;
    }
  }

  // Scan structured read-also and related-article blocks
  for (const match of html.matchAll(
    /data-kbg-block\s*=\s*["'](read-also|related-article)["']([^>]*)>/gi
  )) {
    const kind = (match[1] ?? "").toLowerCase();
    const tail = match[2] ?? "";
    if (kind === "read-also") alsoReadCount += 1;

    const idMatch = tail.match(/\bdata-article-id\s*=\s*["']([^"']+)["']/i);
    const slugMatch = tail.match(/\bdata-slug\s*=\s*["']([^"']+)["']/i);
    const urlMatch = tail.match(/\bdata-url\s*=\s*["']([^"']+)["']/i);

    if (idMatch?.[1] && /^[a-f0-9]{24}$/i.test(idMatch[1].trim())) {
      articleIds.add(idMatch[1].trim());
    }
    const slug =
      slugMatch?.[1]?.trim().toLowerCase() || extractArticleSlugFromUrl(urlMatch?.[1] ?? "");
    if (slug) articleSlugs.add(slug);
  }

  // Check heading structure (H2/H3/H4 ordering)
  let headingCount = 0;
  let lastLevel = 1;
  let hasHeadingOrderIssue = false;
  for (const match of html.matchAll(/<h([1-6])\b/gi)) {
    const level = Number.parseInt(match[1] ?? "2", 10);
    headingCount += 1;
    if (level > lastLevel + 1 && headingCount > 1) {
      hasHeadingOrderIssue = true;
    }
    lastLevel = level;
  }

  return {
    articleIds: Array.from(articleIds),
    articleSlugs: Array.from(articleSlugs),
    internalLinkCount,
    externalLinkCount,
    alsoReadCount,
    headingCount,
    hasHeadingOrderIssue,
  };
}
