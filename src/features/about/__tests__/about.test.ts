import fs from "node:fs";
import path from "node:path";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { Footer } from "@/components/layout/Footer";
import { AboutBanner } from "@/features/about/AboutBanner";
import { AboutPageView } from "@/features/about/AboutPageView";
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
  "megaphone.webp",
  "newspaper-stack.webp",
  "camera.webp",
  "laptop.webp",
  "group-four.webp",
  "person-mic.webp",
  "person-notebook.webp",
  "person-camera.webp",
] as const;

describe("About Us i18n and assets", () => {
  it("provides complete EN and HI About Us copy with 4 aligned values", () => {
    for (const locale of ["en", "hi"] as const) {
      const messages = getMessages(locale);
      expect(messages.nav.aboutUs.length).toBeGreaterThan(0);
      expect(messages.about.metaTitle.length).toBeGreaterThan(0);
      expect(messages.about.banner.title.length).toBeGreaterThan(0);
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
    }
  });

  it("has all extracted WebP assets present and non-empty under public/about", () => {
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

describe("About Us SSR component rendering", () => {
  it("renders a single hero h1, section headings, Footer /about link, and localized copy in EN and HI", () => {
    for (const locale of ["en", "hi"] as const) {
      const messages = getMessages(locale);
      const html = renderToStaticMarkup(
        createElement(
          LocaleProvider,
          { initialLocale: locale } as ComponentProps<typeof LocaleProvider>,
          createElement(AboutBanner),
          createElement(AboutPageView),
          createElement(Footer)
        )
      );

      expect(html.match(/<h1\b/g)).toHaveLength(1);
      expect(html).toContain(messages.about.banner.title);
      expect(html).toContain(messages.about.whoWeAre.title);
      expect(html).toContain(messages.about.cards.believe.title);
      expect(html).toContain(messages.about.cards.mission.title);
      expect(html).toContain(messages.about.cards.promise.title);
      expect(html).toContain(messages.about.values.title);
      expect(html).toContain(encodeURIComponent("/about/group-four.webp"));
      expect(html).toContain(encodeURIComponent("/about/megaphone.webp"));
      expect(html).toContain('href="/"');
      expect(html).toContain('href="/about"');
    }
  });
});
