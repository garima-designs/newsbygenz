import fs from "node:fs";
import path from "node:path";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Reveal, RevealGroup } from "@/components/ui/Reveal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { prefersReducedMotion } from "@/hooks/useReveal";
import articlesData from "@/data/mock/articles.json";
import showsData from "@/data/mock/shows.json";
import videosData from "@/data/mock/videos.json";

describe("Reveal & reduced-motion guarantees", () => {
  it("treats non-DOM/SSR environments as reduced-motion safe so content is never stuck hidden", () => {
    expect(prefersReducedMotion()).toBe(true);

    const html = renderToStaticMarkup(
      createElement(
        "div",
        null,
        createElement(
          Reveal,
          { variant: "fade-up", immediate: true } as ComponentProps<typeof Reveal>,
          createElement("p", null, "Immediate visible copy")
        ),
        createElement(
          RevealGroup,
          { staggerMs: 70 } as ComponentProps<typeof RevealGroup>,
          createElement("span", null, "Child 1"),
          createElement("span", null, "Child 2")
        ),
        createElement(SectionHeader, {
          title: "Latest News",
          subtitle: "Editorial coverage",
          headingId: "latest-heading",
        })
      )
    );

    expect(html).toContain("Immediate visible copy");
    expect(html).toContain("Child 1");
    expect(html).toContain("Child 2");
    expect(html).toContain("Latest News");
    expect(html).toContain('data-revealed="true"');
    expect(html).not.toContain("opacity:0");
  });

  it("ensures every mock article, author, show, and video references existing WebP/AVIF media & blur placeholders", () => {
    const publicDir = path.join(process.cwd(), "public");

    for (const article of articlesData) {
      for (const rel of [article.heroImage.src, article.thumbnail.src, article.author.avatar]) {
        expect(rel.endsWith(".webp"), `${rel} must be .webp`).toBe(true);
        const absWebp = path.join(publicDir, rel.replace(/^\//, ""));
        const absAvif = absWebp.replace(/\.webp$/, ".avif");
        expect(fs.existsSync(absWebp), `${absWebp} missing`).toBe(true);
        expect(fs.existsSync(absAvif), `${absAvif} missing`).toBe(true);
      }
      expect(article.heroImage.blurDataURL).toMatch(/^data:image\/webp;base64,/);
      expect(article.thumbnail.blurDataURL).toMatch(/^data:image\/webp;base64,/);
    }

    for (const show of showsData) {
      expect(show.coverImage.endsWith(".webp")).toBe(true);
      const absWebp = path.join(publicDir, show.coverImage.replace(/^\//, ""));
      expect(fs.existsSync(absWebp)).toBe(true);
      expect(fs.existsSync(absWebp.replace(/\.webp$/, ".avif"))).toBe(true);
      expect(show.blurDataURL).toMatch(/^data:image\/webp;base64,/);
    }

    for (const video of videosData) {
      expect(video.thumbnail.endsWith(".webp")).toBe(true);
      const absWebp = path.join(publicDir, video.thumbnail.replace(/^\//, ""));
      expect(fs.existsSync(absWebp)).toBe(true);
      expect(fs.existsSync(absWebp.replace(/\.webp$/, ".avif"))).toBe(true);
      expect(video.blurDataURL).toMatch(/^data:image\/webp;base64,/);
    }
  });
});
