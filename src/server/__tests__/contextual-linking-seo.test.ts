import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ArticleRichBody } from "@/features/articles/ArticleRichBody";
import {
  buildLocalizedArticleHref,
  buildSafeLinkRel,
  extractArticleSlugFromUrl,
  extractEmbeddedArticleRefsFromHtml,
  parseLinkRelFlags,
  sanitizeLinkHref,
} from "@/lib/editorialLinks";
import { sanitizeArticleHtml } from "@/server/auth/security";
import { applyResolvedArticleLinksToHtml } from "@/server/services/articleLinks.service";

describe("Editorial Hyperlinks, Safe Protocols & Rel Attributes", () => {
  it("allows safe http, https, mailto, and root-relative links and rejects executable URLs", () => {
    expect(sanitizeLinkHref("https://khabarbygenz.com/article/policy-brief")).toBe(
      "https://khabarbygenz.com/article/policy-brief"
    );
    expect(sanitizeLinkHref("http://example.com/report")).toBe("http://example.com/report");
    expect(sanitizeLinkHref("example.com/news")).toBe("https://example.com/news");
    expect(sanitizeLinkHref("mailto:hello@khabarbygenz.com")).toBe("mailto:hello@khabarbygenz.com");
    expect(sanitizeLinkHref("/article/my-story")).toBe("/article/my-story");
    expect(sanitizeLinkHref("/article/my-story?lang=hi")).toBe("/article/my-story?lang=hi");
    expect(sanitizeLinkHref("#section-1")).toBe("#section-1");

    // Dangerous schemes MUST be rejected
    expect(sanitizeLinkHref("javascript:alert(1)")).toBeNull();
    expect(sanitizeLinkHref("  JaVaScRiPt :alert(1)")).toBeNull();
    expect(sanitizeLinkHref("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(sanitizeLinkHref("vbscript:msgbox(1)")).toBeNull();
    expect(sanitizeLinkHref("//evil.example.com/phish")).toBeNull();
    expect(sanitizeLinkHref("")).toBeNull();
  });

  it("extracts article slugs from paths and full Khabar By GenZ URLs", () => {
    expect(extractArticleSlugFromUrl("/article/budget-2026-explainer")).toBe(
      "budget-2026-explainer"
    );
    expect(
      extractArticleSlugFromUrl("https://khabarbygenz.com/article/budget-2026-explainer?lang=hi")
    ).toBe("budget-2026-explainer");
    expect(
      extractArticleSlugFromUrl("https://www.khabarbygenz.com/article/youth-jobs-report")
    ).toBe("youth-jobs-report");
    expect(extractArticleSlugFromUrl("https://example.com/article/not-ours")).toBeNull();
  });

  it("builds localized internal links and safe rel attributes without forcing nofollow", () => {
    expect(buildLocalizedArticleHref("budget-2026", "en")).toBe("/article/budget-2026");
    expect(buildLocalizedArticleHref("budget-2026", "hi", { hasHi: true })).toBe(
      "/article/budget-2026?lang=hi"
    );
    expect(buildLocalizedArticleHref("budget-2026", "hi", { hasHi: false })).toBe(
      "/article/budget-2026"
    );

    expect(buildSafeLinkRel({ isInternal: true, openInNewTab: false })).toBeNull();
    expect(buildSafeLinkRel({ isInternal: false, openInNewTab: true })).toBe("noopener noreferrer");
    expect(
      buildSafeLinkRel({ isInternal: false, openInNewTab: true, sponsored: true, nofollow: true })
    ).toBe("noopener noreferrer nofollow sponsored");
    expect(parseLinkRelFlags("noopener noreferrer ugc")).toEqual({
      nofollow: false,
      sponsored: false,
      ugc: true,
    });
  });

  it("sanitizes link HTML on the server while preserving internal refs and editorial rel", () => {
    const dirty = [
      '<p>Read our <a href="/article/budget-2026" data-article-id="507f1f77bcf86cd799439011" data-slug="budget-2026" data-link-type="internal">budget report</a>',
      'and <a href="https://example.org/data" target="_blank" rel="sponsored">sponsor study</a>',
      'and <a href="javascript:alert(1)">bad link</a>.</p>',
    ].join(" ");

    const clean = sanitizeArticleHtml(dirty);
    expect(clean).toContain('href="/article/budget-2026"');
    expect(clean).toContain('data-article-id="507f1f77bcf86cd799439011"');
    expect(clean).toContain('data-link-type="internal"');
    expect(clean).not.toMatch(/budget-2026[^>]*nofollow/);
    expect(clean).toContain('rel="sponsored noopener noreferrer"');
    expect(clean).not.toContain("javascript:");
  });
});

describe("Also Read Blocks, SSR Link Resolution & Bilingual Rendering", () => {
  const TARGET_ID = "507f1f77bcf86cd799439011";
  const DEAD_ID = "507f1f77bcf86cd799439099";

  it("extracts internal links, Also Read blocks, and heading structure for editorial checklist", () => {
    const html = `
      <h2>Background</h2>
      <p>See <a href="/article/policy-brief" data-article-id="${TARGET_ID}" data-slug="policy-brief" data-link-type="internal">policy brief</a>.</p>
      <p>Source: <a href="https://example.com/report" target="_blank">External report</a>.</p>
      <div data-kbg-block="read-also" data-article-id="${TARGET_ID}" data-slug="policy-brief" data-url="/article/policy-brief" data-title="Policy Brief Headline">Also Read</div>
      <h3>Details</h3>
    `;
    const refs = extractEmbeddedArticleRefsFromHtml(html);
    expect(refs.articleIds).toEqual([TARGET_ID]);
    expect(refs.articleSlugs).toEqual(["policy-brief"]);
    expect(refs.internalLinkCount).toBe(1);
    expect(refs.externalLinkCount).toBe(1);
    expect(refs.alsoReadCount).toBe(1);
    expect(refs.headingCount).toBe(2);
    expect(refs.hasHeadingOrderIssue).toBe(false);
  });

  it("rewrites published internal refs to localized canonical URLs and hides unpublished targets", () => {
    const byId = new Map([
      [
        TARGET_ID,
        {
          id: TARGET_ID,
          slug: "updated-policy-slug",
          title: "Updated Policy Headline",
          titleHi: "अपडेटेड नीति शीर्षक",
          hasEn: true,
          hasHi: true,
          category: "politiq",
        },
      ],
    ]);
    const bySlug = new Map([
      [
        "old-policy-slug",
        {
          id: TARGET_ID,
          slug: "updated-policy-slug",
          title: "Updated Policy Headline",
          titleHi: "अपडेटेड नीति शीर्षक",
          hasEn: true,
          hasHi: true,
          category: "politiq",
        },
      ],
    ]);

    const html = [
      `<p>Check <a href="/article/old-policy-slug" data-article-id="${TARGET_ID}" data-slug="old-policy-slug" data-link-type="internal">this report</a>`,
      `and <a href="/article/deleted-story" data-article-id="${DEAD_ID}" data-slug="deleted-story" data-link-type="internal">removed story</a>.</p>`,
      `<div data-kbg-block="read-also" data-article-id="${TARGET_ID}" data-slug="old-policy-slug" data-url="/article/old-policy-slug" data-title="Old Headline">Also Read</div>`,
      `<div data-kbg-block="read-also" data-article-id="${DEAD_ID}" data-slug="deleted-story" data-url="/article/deleted-story" data-title="Unpublished Story">Also Read</div>`,
    ].join("\n");

    const resolvedHi = applyResolvedArticleLinksToHtml(html, "hi", byId, bySlug);
    expect(resolvedHi).toContain('href="/article/updated-policy-slug?lang=hi"');
    expect(resolvedHi).not.toContain('href="/article/deleted-story"');
    expect(resolvedHi).toContain('data-url="/article/updated-policy-slug?lang=hi"');
    expect(resolvedHi).toContain('data-title-hi="अपडेटेड नीति शीर्षक"');
    expect(resolvedHi).toContain(
      'data-article-id="507f1f77bcf86cd799439099" data-slug="deleted-story" data-url="/article/deleted-story" data-title="Unpublished Story" data-hidden="1"'
    );

    const enHtml = renderToStaticMarkup(
      createElement(ArticleRichBody, {
        html: applyResolvedArticleLinksToHtml(html, "en", byId, bySlug),
        locale: "en",
      })
    );
    expect(enHtml).toContain("ALSO READ");
    expect(enHtml).toContain('href="/article/updated-policy-slug"');
    expect(enHtml).toContain("Updated Policy Headline");
    expect(enHtml).not.toContain("Unpublished Story");

    const hiMarkup = renderToStaticMarkup(
      createElement(ArticleRichBody, {
        html: resolvedHi,
        locale: "hi",
      })
    );
    expect(hiMarkup).toContain("यह भी पढ़ें");
    expect(hiMarkup).toContain('href="/article/updated-policy-slug?lang=hi"');
    expect(hiMarkup).toContain("अपडेटेड नीति शीर्षक");
    expect(hiMarkup).not.toContain("Unpublished Story");
  });
});
