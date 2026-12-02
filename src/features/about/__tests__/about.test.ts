import fs from "node:fs";
import path from "node:path";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { Footer } from "@/components/layout/Footer";
import { ABOUT_STATS } from "@/data/about.stats";
import { AboutBanner } from "@/features/about/AboutBanner";
import { AnimatedCounter } from "@/features/about/AboutCountersSection";
import { AboutBreadcrumbBar, AboutPageView } from "@/features/about/AboutPageView";
import { LocaleProvider } from "@/i18n/context";
import { getMessages } from "@/i18n/messages";
import { CATEGORIES } from "@/lib/categories.config";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => "/about",
}));

const REQUIRED_ABOUT_ASSETS = [
  "banner-strip.webp",
  "group-four.webp",
  "person-mic.webp",
  "person-notebook.webp",
  "person-camera.webp",
] as const;

describe("About Us i18n, stats, and assets", () => {
  it("provides complete EN and HI copy for every About Us section", () => {
    for (const locale of ["en", "hi"] as const) {
      const messages = getMessages(locale);
      expect(messages.nav.aboutUs.length).toBeGreaterThan(0);
      expect(messages.about.metaTitle.length).toBeGreaterThan(0);
      expect(messages.about.banner.title.length).toBeGreaterThan(0);
      expect(messages.about.banner.stripAlt.length).toBeGreaterThan(0);
      expect(messages.about.whoWeAre.paragraphs).toHaveLength(3);
      expect(messages.about.cards.believe.body.length).toBeGreaterThan(10);
      expect(messages.about.cards.mission.body.length).toBeGreaterThan(10);
      expect(messages.about.cards.promise.body.length).toBeGreaterThan(10);
      expect(messages.about.values.items.map((item) => item.id)).toEqual([
        "credible",
        "curious",
        "youth-first",
        "no-cap",
      ]);

      // New sections: numbers, cover (all 7 categories), workflow (4 steps), marquee, cta
      expect(messages.about.numbers.heading.length).toBeGreaterThan(0);
      for (const stat of ABOUT_STATS) {
        expect(messages.about.numbers.items[stat.id].label.length).toBeGreaterThan(0);
        expect(messages.about.numbers.items[stat.id].hint.length).toBeGreaterThan(0);
      }

      expect(messages.about.cover.title.length).toBeGreaterThan(0);
      for (const category of CATEGORIES) {
        expect(messages.about.cover.categories[category.slug].label.length).toBeGreaterThan(0);
        expect(messages.about.cover.categories[category.slug].tagline.length).toBeGreaterThan(0);
      }

      expect(messages.about.workflow.steps.map((step) => step.id)).toEqual([
        "spot",
        "verify",
        "simplify",
        "share",
      ]);
      expect(messages.about.marquee.items.length).toBeGreaterThanOrEqual(5);
      expect(messages.about.cta.title.length).toBeGreaterThan(0);
      expect(messages.about.cta.tipLabel.length).toBeGreaterThan(0);
      expect(messages.about.cta.followYoutubeLabel.length).toBeGreaterThan(0);
      expect(messages.about.cta.subscribeLabel.length).toBeGreaterThan(0);
    }
  });

  it("uses real category count (7+) in ABOUT_STATS", () => {
    const categoriesStat = ABOUT_STATS.find((stat) => stat.id === "categories");
    expect(categoriesStat?.target).toBe(CATEGORIES.length);
    expect(categoriesStat?.target).toBe(7);
    expect(categoriesStat?.isPlaceholder).toBe(false);
  });

  it("has banner-strip and framed portrait WebP assets present under public/about", () => {
    for (const filename of REQUIRED_ABOUT_ASSETS) {
      const fullPath = path.join(process.cwd(), "public", "about", filename);
      expect(fs.existsSync(fullPath), `${filename} should exist`).toBe(true);
      expect(fs.statSync(fullPath).size, `${filename} should be non-empty`).toBeGreaterThan(100);
    }
  });

  it("includes /about in the generated sitemap", async () => {
    const entries = await sitemap();
    expect(entries.some((entry) => entry.url.endsWith("/about"))).toBe(true);
  });
});

describe("About Us counters & SSR component rendering", () => {
  it("renders final counter values immediately under prefers-reduced-motion", () => {
    for (const stat of ABOUT_STATS) {
      const html = renderToStaticMarkup(
        createElement(AnimatedCounter, {
          target: stat.target,
          suffix: stat.suffix,
          active: false,
          reducedMotion: true,
        })
      );
      expect(html).toContain(`${stat.target}${stat.suffix}`);
    }
  });

  it("renders breadcrumb above banner, single h1, all sections, and CTA links in EN and HI", () => {
    for (const locale of ["en", "hi"] as const) {
      const messages = getMessages(locale);
      const html = renderToStaticMarkup(
        createElement(
          LocaleProvider,
          { initialLocale: locale } as ComponentProps<typeof LocaleProvider>,
          createElement(AboutBreadcrumbBar),
          createElement(AboutBanner),
          createElement(AboutPageView),
          createElement(Footer)
        )
      );

      expect(html.match(/<h1\b/g)).toHaveLength(1);
      // Slim breadcrumb row appears before hero h1
      expect(html.indexOf(messages.nav.breadcrumbAria)).toBeLessThan(
        html.indexOf(messages.about.banner.title)
      );
      expect(html).toContain(messages.about.banner.title);
      expect(html).toContain(messages.about.whoWeAre.title);
      expect(html).toContain(messages.about.numbers.heading);
      expect(html).toContain(messages.about.cover.title);
      expect(html).toContain(messages.about.workflow.title);
      expect(html).toContain(messages.about.values.title);
      expect(html).toContain(messages.about.cta.title);
      expect(html).toContain("mailto:");
      expect(html).toContain(encodeURIComponent("/about/banner-strip.webp"));
      expect(html).toContain(encodeURIComponent("/about/group-four.webp"));
      expect(html).toContain(encodeURIComponent("/brand/mark-mic.png?v=3"));
    }
  });
});
