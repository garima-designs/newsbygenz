import fs from "node:fs";
import path from "node:path";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { buildPagesSitemapXml } from "@/server/services/sitemaps.service";
import { Footer } from "@/components/layout/footer/Footer";
import { FOOTER_COVERAGE_LINKS } from "@/components/layout/footer/footer.config";
import { MobileDrawer } from "@/components/layout/MobileDrawer";
import { AboutBanner } from "@/features/about/AboutBanner";
import { BeliefCards } from "@/features/about/BeliefCards";
import { ValuesGrid } from "@/features/about/ValuesGrid";
import { WhoWeAre } from "@/features/about/WhoWeAre";
import { DEFAULT_ABOUT_ASSETS, getAboutContent } from "@/features/about/about.content";
import CareersPage from "@/app/(site)/careers/page";
import PrivacyPage from "@/app/(site)/privacy/page";
import StaffPage from "@/app/(site)/staff/page";
import TermsPage from "@/app/(site)/terms/page";
import TipsPage from "@/app/(site)/tips/page";
import { LocaleProvider } from "@/i18n/context";
import { getMessages } from "@/i18n/messages";
import { CATEGORIES, isCategorySlug } from "@/lib/categories.config";
import { SITE_CONFIG } from "@/lib/site.config";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => "/about",
}));

const REQUIRED_ABOUT_ASSETS = [
  "banner-megaphone.webp",
  "banner-news.webp",
  "banner-camera.webp",
  "banner-laptop.webp",
  "values-megaphone.webp",
  "people-group.webp",
  "person-mic.webp",
  "person-pen.webp",
  "person-camera.webp",
] as const;

describe("Footer configuration & bilingual copy", () => {
  it("maps every footer coverage item to a real category slug and covers all 7 categories", () => {
    const slugs = FOOTER_COVERAGE_LINKS.map((item) => item.slug);
    expect(slugs.every((slug) => isCategorySlug(slug))).toBe(true);
    expect(new Set(slugs)).toEqual(new Set(CATEGORIES.map((c) => c.slug)));
  });

  it("provides full EN and HI keys for footer, about, and static info pages", () => {
    for (const locale of ["en", "hi"] as const) {
      const messages = getMessages(locale);

      expect(messages.footer.description.length).toBeGreaterThan(10);
      expect(messages.footer.coverageHeading.length).toBeGreaterThan(0);
      expect(messages.footer.contactHeading.length).toBeGreaterThan(0);
      expect(messages.footer.career.length).toBeGreaterThan(0);
      expect(messages.footer.tipsForUs.length).toBeGreaterThan(0);
      expect(messages.footer.staff.length).toBeGreaterThan(0);

      for (const item of FOOTER_COVERAGE_LINKS) {
        const links = messages.footer.coverageLinks as Record<string, string>;
        expect(links[item.slug]?.length ?? 0).toBeGreaterThan(0);
      }

      for (const key of ["instagram", "facebook", "x", "linkedin", "gmail"] as const) {
        expect(messages.footer.socials[key].length).toBeGreaterThan(0);
      }

      expect(messages.about.banner.title.length).toBeGreaterThan(0);
      expect(messages.about.whoWeAre.paragraphs).toHaveLength(3);
      expect(messages.about.values.megaphoneAlt.length).toBeGreaterThan(0);
      expect(messages.about.values.items.map((item) => item.id)).toEqual([
        "credible",
        "curious",
        "youth-first",
        "no-cap",
      ]);

      for (const routeKey of ["tips", "staff", "careers", "privacy", "terms"] as const) {
        expect(messages.staticPages[routeKey].title.length).toBeGreaterThan(0);
        expect(messages.staticPages[routeKey].lead.length).toBeGreaterThan(10);
      }
    }
  });
});

describe("About Us assets & sitemap routes", () => {
  it("has all required WebP assets present and non-empty under public/about", () => {
    for (const filename of REQUIRED_ABOUT_ASSETS) {
      const fullPath = path.join(process.cwd(), "public", "about", filename);
      expect(fs.existsSync(fullPath), `${filename} should exist`).toBe(true);
      expect(fs.statSync(fullPath).size, `${filename} should be non-empty`).toBeGreaterThan(100);
    }
  });

  it("includes /about, /tips, /our-team, /careers, /privacy, and /terms in pages sitemap XML", async () => {
    const xml = await buildPagesSitemapXml();
    for (const route of ["/about", "/tips", "/our-team", "/careers", "/privacy", "/terms"]) {
      expect(xml, `${route} in sitemap`).toContain(`<loc>${SITE_CONFIG.url}${route}</loc>`);
    }
  });
});

describe("About, Footer, and Info Page SSR rendering", () => {
  it("renders theme-adaptive About sections, Footer columns, and Drawer links in EN & HI", () => {
    for (const locale of ["en", "hi"] as const) {
      const about = getAboutContent(locale);
      const html = renderToStaticMarkup(
        createElement(
          LocaleProvider,
          { initialLocale: locale } as ComponentProps<typeof LocaleProvider>,
          createElement(MobileDrawer, {
            open: true,
            onClose: vi.fn(),
            returnFocusRef: { current: null },
          }),
          createElement(AboutBanner, {
            banner: about.banner,
            breadcrumbLabel: about.breadcrumb,
          }),
          createElement(WhoWeAre, { whoWeAre: about.whoWeAre, assets: DEFAULT_ABOUT_ASSETS }),
          createElement(BeliefCards, {
            cards: about.cards,
            ariaLabel: about.breadcrumb,
            assets: DEFAULT_ABOUT_ASSETS,
          }),
          createElement(ValuesGrid, { values: about.values, assets: DEFAULT_ABOUT_ASSETS }),
          createElement(Footer, { locale })
        )
      );

      expect(html.match(/<h1\b/g)).toHaveLength(1);
      expect(html).not.toContain("brand-dark");
      expect(html).not.toContain("banner-strip-dark");
      expect(html).toContain(about.banner.title);
      expect(html).toContain(about.whoWeAre.title);
      expect(html).toContain(about.cards.believe.title);
      expect(html).toContain(about.cards.mission.title);
      expect(html).toContain(about.cards.promise.title);
      expect(html).toContain(about.values.title);
      expect(html).toContain(encodeURIComponent("/about/banner-megaphone.webp"));
      expect(html).toContain(encodeURIComponent("/about/banner-news.webp"));
      expect(html).toContain(encodeURIComponent("/about/banner-camera.webp"));
      expect(html).toContain(encodeURIComponent("/about/banner-laptop.webp"));
      expect(html).toContain(encodeURIComponent("/about/values-megaphone.webp"));
      expect(html).toContain(encodeURIComponent("/about/people-group.webp"));
      expect(html).toContain("bg-footer-bg");
      expect(html).toContain("text-footer-text");
      expect(html).toContain(`mailto:${SITE_CONFIG.contactEmail}`);
      expect(html).toContain('href="/tips"');
      expect(html).toContain('href="/our-team"');
      expect(html).toContain('href="/careers"');
      expect(html).toContain('href="/about"');
    }
  });

  it("renders /tips, /staff, /careers, /privacy, and /terms placeholder pages cleanly", () => {
    for (const PageComponent of [TipsPage, StaffPage, CareersPage, PrivacyPage, TermsPage]) {
      const html = renderToStaticMarkup(createElement(PageComponent));
      expect(html.match(/<h1\b/g)).toHaveLength(1);
    }
  });
});
