import fs from "node:fs";
import path from "node:path";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { Footer } from "@/components/layout/Footer";
import { MobileDrawer } from "@/components/layout/MobileDrawer";
import { AboutBanner } from "@/features/about/AboutBanner";
import { AboutBreadcrumbBar, AboutPageView } from "@/features/about/AboutPageView";
import { LocaleProvider } from "@/i18n/context";
import { getMessages } from "@/i18n/messages";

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
  "people-group.webp",
  "person-mic.webp",
  "person-pen.webp",
  "person-camera.webp",
] as const;

describe("About Us i18n, navigation, and extracted assets", () => {
  it("provides complete EN and HI About Us copy matching reference sections", () => {
    for (const locale of ["en", "hi"] as const) {
      const messages = getMessages(locale);
      expect(messages.nav.aboutUs.length).toBeGreaterThan(0);
      expect(messages.about.metaTitle.length).toBeGreaterThan(0);
      expect(messages.about.metaDescription.length).toBeGreaterThan(0);
      expect(messages.about.breadcrumb.length).toBeGreaterThan(0);
      expect(messages.about.banner.title.length).toBeGreaterThan(0);
      expect(messages.about.banner.tagline.length).toBeGreaterThan(0);
      expect(messages.about.banner.stripAlt.length).toBeGreaterThan(0);
      expect(messages.about.whoWeAre.badge.length).toBeGreaterThan(0);
      expect(messages.about.whoWeAre.title.length).toBeGreaterThan(0);
      expect(messages.about.whoWeAre.paragraphs).toHaveLength(3);
      expect(messages.about.cards.believe.body.length).toBeGreaterThan(10);
      expect(messages.about.cards.mission.body.length).toBeGreaterThan(10);
      expect(messages.about.cards.promise.body.length).toBeGreaterThan(10);
      expect(messages.about.values.title.length).toBeGreaterThan(0);
      expect(messages.about.values.items.map((item) => item.id)).toEqual([
        "credible",
        "curious",
        "youth-first",
        "no-cap",
      ]);
    }
  });

  it("has banner-strip and all 4 sticker portrait WebP assets under public/about", () => {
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

describe("About Us SSR structure and drawer/footer links", () => {
  it("renders breadcrumb above banner, single h1, exact reference sections, drawer and footer /about links", () => {
    for (const locale of ["en", "hi"] as const) {
      const messages = getMessages(locale);
      const html = renderToStaticMarkup(
        createElement(
          LocaleProvider,
          { initialLocale: locale } as ComponentProps<typeof LocaleProvider>,
          createElement(MobileDrawer, {
            open: true,
            onClose: vi.fn(),
            returnFocusRef: { current: null },
          }),
          createElement(AboutBreadcrumbBar),
          createElement("div", { className: "brand-dark" }, [
            createElement(AboutBanner, { key: "banner" }),
            createElement(AboutPageView, { key: "view" }),
          ]),
          createElement(Footer)
        )
      );

      expect(html.match(/<h1\b/g)).toHaveLength(1);
      expect(html.indexOf(messages.nav.breadcrumbAria)).toBeLessThan(html.indexOf("<h1"));
      expect(html).toContain(messages.about.banner.title);
      expect(html).toContain(messages.about.whoWeAre.title);
      expect(html).toContain(messages.about.cards.believe.title);
      expect(html).toContain(messages.about.cards.mission.title);
      expect(html).toContain(messages.about.cards.promise.title);
      expect(html).toContain(messages.about.values.title);
      expect(html).toContain(encodeURIComponent("/about/banner-strip.webp"));
      expect(html).toContain(encodeURIComponent("/about/people-group.webp"));
      expect(html).toContain(encodeURIComponent("/about/person-mic.webp"));
      expect(html).toContain(encodeURIComponent("/about/person-pen.webp"));
      expect(html).toContain(encodeURIComponent("/about/person-camera.webp"));
      expect(html.match(/href="\/about"/g)?.length).toBeGreaterThanOrEqual(2);
    }
  });
});
