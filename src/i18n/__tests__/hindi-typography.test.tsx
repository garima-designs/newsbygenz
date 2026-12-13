import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  FALLBACK_PUBLIC_SETTINGS,
  SiteSettingsProvider,
} from "@/components/providers/SiteSettingsContext";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ArticleCard } from "@/features/articles/ArticleCard";
import { HeroContent } from "@/features/hero/HeroContent";
import { LocaleProvider } from "@/i18n/context";
import { CATEGORIES } from "@/lib/categories.config";
import type { Article } from "@/types";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const LONG_HINDI_SAMPLE_ARTICLE: Article = {
  id: "hi-typo-1",
  slug: "hindi-typography-check",
  title: "Long English Headline About Parliamentary Accountability And Digital Governance",
  titleHighlight: "Parliamentary",
  excerpt: "English excerpt sample.",
  body: ["Paragraph text."],
  category: "politiq",
  tag: "Parliament",
  author: { name: "Desk Reporter", avatar: "/brand/logo-app-icon.png" },
  publishedAt: "2026-12-10T10:00:00.000Z",
  readTimeMinutes: 4,
  heroImage: {
    src: "/brand/logo-app-icon.png",
    alt: "Cover",
    focalPoint: { x: 50, y: 50 },
  },
  thumbnail: {
    src: "/brand/logo-app-icon.png",
    alt: "Cover",
  },
  isFeatured: false,
  featuredOrder: 0,
  status: "published",
  translations: {
    hi: {
      title: "पॉलिटिक्यू: संसद की जवाबदेही, युवाओं की आवाज़ और डिजिटल नीति पर विस्तृत राष्ट्रीय रिपोर्ट",
      standfirst: "हिन्दी शीर्षक और मात्राओं के लिए संतुलित स्थान।",
      body: "<p>विस्तृत समाचार विवरण।</p>",
      heroHighlight: "पॉलिटिक्यू",
      status: "ready",
      readTimeMinutes: 5,
    },
  },
};

describe("Phase 5: Hindi Devanagari & non-truncating headings", () => {
  it("enforces Devanagari heading/body rules cleanly inside globals.css", () => {
    const css = fs.readFileSync(path.join(process.cwd(), "src", "styles", "globals.css"), "utf8");
    expect(css).toContain(":lang(hi)");
    expect(css).toContain("line-height: 1.45");
    expect(css).toContain("line-height: 1.7");
    expect(css).toContain("padding-block: 0.08em");
    expect(css).toContain("font-style: normal");
    expect(css).toContain("text-transform: none");
  });

  it("renders long Hindi and English headings cleanly without truncation or Devanagari italic", () => {
    const hiCategories = CATEGORIES.map((c) => ({
      ...c,
      labelHi: c.slug === "politiq" ? "पॉलिटिक्यू और लोकतंत्र" : c.label,
    }));

    const sectionHtml = renderToStaticMarkup(
      <LocaleProvider initialLocale="hi">
        <SectionHeader
          title="पॉलिटिक्यू और राष्ट्रीय संवाद"
          subtitle="नीति, संसद और नागरिक सरोकारों पर गंभीर चर्चा।"
          headingId="hi-sec-heading"
          actionHref="/politiq"
          actionLabel="सभी देखें"
        />
      </LocaleProvider>
    );
    expect(sectionHtml).toContain("पॉलिटिक्यू और राष्ट्रीय संवाद");
    expect(sectionHtml).not.toContain("truncate");
    expect(sectionHtml).toContain("overflow-visible");

    const heroHiHtml = renderToStaticMarkup(
      <SiteSettingsProvider settings={FALLBACK_PUBLIC_SETTINGS} activeCategories={hiCategories}>
        <LocaleProvider initialLocale="hi">
          <HeroContent article={LONG_HINDI_SAMPLE_ARTICLE} />
        </LocaleProvider>
      </SiteSettingsProvider>
    );
    expect(heroHiHtml).toContain("पॉलिटिक्यू");
    expect(heroHiHtml).not.toContain('data-latin="true"');
    expect(heroHiHtml).toContain("not-italic");

    const cardHiHtml = renderToStaticMarkup(
      <LocaleProvider initialLocale="hi">
        <ArticleCard article={LONG_HINDI_SAMPLE_ARTICLE} badgeLabel="पॉलिटिक्यू" />
      </LocaleProvider>
    );
    expect(cardHiHtml).toContain('lang="hi"');
    expect(cardHiHtml).toContain("py-[0.08em]");
  });
});
