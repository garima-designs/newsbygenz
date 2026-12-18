import mongoose from "mongoose";
import { HTMLElement, parse } from "node-html-parser";
import type { Locale } from "@/i18n/config";
import {
  buildLocalizedArticleHref,
  extractArticleSlugFromUrl,
  extractEmbeddedArticleRefsFromHtml,
} from "@/lib/editorialLinks";
import { connectToDatabase, isDatabaseConfigured } from "@/server/db/connect";
import { ArticleModel } from "@/server/models";

interface ResolvedTarget {
  id: string;
  slug: string;
  title: string;
  titleHi: string;
  hasEn: boolean;
  hasHi: boolean;
  category: string;
}

interface RawTargetDoc {
  _id: mongoose.Types.ObjectId;
  slug: string;
  previousSlugs?: string[];
  title?: string;
  titleHi?: string;
  category: string;
  translations?: {
    hi?: {
      title?: string;
      status?: string;
    };
  };
  hasEnBody?: boolean;
  hasHiBody?: boolean;
}

/**
 * Pure HTML resolver that rewrites internal `<a>` links and `[data-kbg-block="read-also"]`
 * blocks using a pre-fetched map of currently published articles.
 * Prevents broken or unauthorized links when a target becomes unpublished or deleted.
 */
export function applyResolvedArticleLinksToHtml(
  html: string,
  locale: Locale,
  byId: Map<string, ResolvedTarget>,
  bySlug: Map<string, ResolvedTarget>
): string {
  if (!html || !html.trim()) return html;
  if (
    !html.includes("read-also") &&
    !html.includes("related-article") &&
    !html.includes("data-article-id") &&
    !html.includes("/article/")
  ) {
    return html;
  }

  const root = parse(html, { comment: false });
  let mutated = false;

  const findTarget = (articleId?: string, slug?: string): ResolvedTarget | undefined => {
    if (articleId && byId.has(articleId)) return byId.get(articleId);
    if (slug && bySlug.has(slug.toLowerCase())) return bySlug.get(slug.toLowerCase());
    return undefined;
  };

  // 1. Resolve inline internal <a> tags
  for (const anchor of root.querySelectorAll("a")) {
    const idAttr = (anchor.getAttribute("data-article-id") || "").trim();
    const slugAttr = (anchor.getAttribute("data-slug") || "").trim().toLowerCase();
    const hrefAttr = (anchor.getAttribute("href") || "").trim();
    const slugFromHref = extractArticleSlugFromUrl(hrefAttr);
    const isTrackedInternal = Boolean(
      idAttr || slugAttr || slugFromHref || anchor.getAttribute("data-link-type") === "internal"
    );
    if (!isTrackedInternal) continue;

    const target = findTarget(idAttr, slugAttr || slugFromHref || undefined);
    if (target) {
      const nextHref = buildLocalizedArticleHref(target.slug, locale, {
        hasHi: target.hasHi,
        hasEn: target.hasEn,
      });
      if (hrefAttr !== nextHref) {
        anchor.setAttribute("href", nextHref);
        mutated = true;
      }
      anchor.setAttribute("data-slug", target.slug);
    } else if (idAttr || slugAttr || slugFromHref) {
      // Target article is unpublished or deleted — unwrap anchor into plain text so Google never hits 404
      anchor.replaceWith(new HTMLElement("span", { class: "text-text" }, anchor.innerHTML, root));
      mutated = true;
    }
  }

  // 2. Resolve structured `read-also` and `related-article` blocks
  for (const block of root.querySelectorAll(
    '[data-kbg-block="read-also"], [data-kbg-block="related-article"]'
  )) {
    const blockType = block.getAttribute("data-kbg-block");
    const idAttr = (block.getAttribute("data-article-id") || "").trim();
    const slugAttr = (block.getAttribute("data-slug") || "").trim().toLowerCase();
    const urlAttr = (block.getAttribute("data-url") || "").trim();
    const slugFromUrl = extractArticleSlugFromUrl(urlAttr);
    const hasInternalRef = Boolean(idAttr || slugAttr || slugFromUrl);

    if (!hasInternalRef) continue;

    const target = findTarget(idAttr, slugAttr || slugFromUrl || undefined);
    if (target) {
      const nextHref = buildLocalizedArticleHref(target.slug, locale, {
        hasHi: target.hasHi,
        hasEn: target.hasEn,
      });
      block.setAttribute("data-slug", target.slug);
      block.setAttribute("data-url", nextHref);
      block.setAttribute("data-category", target.category);
      block.setAttribute("data-has-hi", target.hasHi ? "1" : "0");
      if (!block.getAttribute("data-custom-title")?.trim()) {
        block.setAttribute("data-title", target.title);
        if (target.titleHi) block.setAttribute("data-title-hi", target.titleHi);
      }
      block.setAttribute("data-lang", locale);
      if (blockType === "read-also") {
        block.setAttribute("data-resolved", "1");
      }
      mutated = true;
    } else {
      // Hide unpublished/deleted target cleanly on public pages without destroying DB reference
      block.setAttribute("data-hidden", "1");
      mutated = true;
    }
  }

  return mutated ? root.toString() : html;
}

/**
 * Fetches live metadata for all internal article references in one bounded batched Mongo query
 * and resolves safe canonical EN/HI links for SSR output.
 */
export async function resolveArticleInlineLinksAndBlocks(
  html: string,
  locale: Locale
): Promise<string> {
  if (!html || !isDatabaseConfigured()) return html;
  const refs = extractEmbeddedArticleRefsFromHtml(html);
  if (refs.articleIds.length === 0 && refs.articleSlugs.length === 0) {
    return html;
  }

  try {
    await connectToDatabase();
    const validObjectIds = refs.articleIds
      .filter((id) => mongoose.isValidObjectId(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    const orClauses: Record<string, unknown>[] = [];
    if (validObjectIds.length > 0) orClauses.push({ _id: { $in: validObjectIds } });
    if (refs.articleSlugs.length > 0) {
      orClauses.push({ slug: { $in: refs.articleSlugs } });
      orClauses.push({ previousSlugs: { $in: refs.articleSlugs } });
    }
    if (orClauses.length === 0) return html;

    const docs = (await ArticleModel.find(
      {
        status: "published",
        publishedAt: { $lte: new Date() },
        $or: orClauses,
      },
      {
        _id: 1,
        slug: 1,
        previousSlugs: 1,
        title: 1,
        titleHi: 1,
        category: 1,
        "translations.hi.title": 1,
        "translations.hi.status": 1,
        hasEnBody: {
          $gt: [{ $strLenCP: { $ifNull: ["$body", ""] } }, 0],
        },
        hasHiBody: {
          $or: [
            { $gt: [{ $strLenCP: { $ifNull: ["$translations.hi.body", ""] } }, 0] },
            { $gt: [{ $strLenCP: { $ifNull: ["$bodyHi", ""] } }, 0] },
          ],
        },
      }
    ).lean()) as unknown as RawTargetDoc[];

    const byId = new Map<string, ResolvedTarget>();
    const bySlug = new Map<string, ResolvedTarget>();
    for (const doc of docs) {
      const titleHi = String(doc.translations?.hi?.title || doc.titleHi || "").trim();
      const titleEn = String(doc.title || "").trim();
      const resolved: ResolvedTarget = {
        id: doc._id.toString(),
        slug: doc.slug,
        title: titleEn || titleHi || doc.slug,
        titleHi,
        hasEn: Boolean(titleEn && doc.hasEnBody !== false),
        hasHi: Boolean(titleHi && doc.hasHiBody),
        category: doc.category,
      };
      byId.set(resolved.id, resolved);
      bySlug.set(doc.slug.toLowerCase(), resolved);
      for (const prev of doc.previousSlugs ?? []) {
        if (prev) bySlug.set(prev.toLowerCase(), resolved);
      }
    }

    return applyResolvedArticleLinksToHtml(html, locale, byId, bySlug);
  } catch {
    return html;
  }
}

/**
 * Resolves a redirect target when an authorized editor changed a published article's slug.
 */
export async function findRedirectSlugForPreviousSlug(oldSlug: string): Promise<string | null> {
  if (!oldSlug || !isDatabaseConfigured()) return null;
  try {
    await connectToDatabase();
    const doc = await ArticleModel.findOne(
      { previousSlugs: oldSlug.toLowerCase(), status: "published" },
      { slug: 1 }
    ).lean();
    return doc?.slug && doc.slug !== oldSlug ? doc.slug : null;
  } catch {
    return null;
  }
}
