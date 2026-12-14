/* eslint-disable react/no-children-prop */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  FALLBACK_PUBLIC_SETTINGS,
  SiteSettingsProvider,
} from "@/components/providers/SiteSettingsContext";
import { ArticlePageView } from "@/features/articles/ArticlePageView";
import { ArticleSection } from "@/features/articles/ArticleSection";
import { AuthorArchiveView } from "@/features/articles/AuthorArchiveView";
import { CategoryPageView } from "@/features/articles/CategoryPageView";
import { LocaleProvider } from "@/i18n/context";
import { formatAuthorByline } from "@/i18n/localized";
import { getMessages } from "@/i18n/messages";
import { CATEGORIES, ENTERTAINMENT_ZILA_TAGS, POLITIQ_TAGS } from "@/lib/categories.config";
import { OFFICIAL_CATEGORY_HINDI_NAMES, transliterateNameToDevanagari } from "@/lib/hindiGlossary";
import type { Article, CategoryConfig } from "@/types";
import { transliterateAuthorName } from "../../../scripts/hindi-seed-helpers.mjs";

vi.mock("next/navigation", () => ({
  usePathname: () => "/politiq",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams("lang=hi"),
}));

const HINDI_CATEGORIES: CategoryConfig[] = CATEGORIES.map((cat, idx) => ({
  ...cat,
  order: idx + 1,
  labelHi: OFFICIAL_CATEGORY_HINDI_NAMES[cat.slug] ?? cat.labelHi,
}));

const AUTHOR_VANSHIKA = {
  id: "auth-vanshika",
  name: "Vanshika Khobey",
  nameHi: "वंशिका खोबे",
  slug: "vanshika-khobey",
  avatar: "/brand/logo-app-icon.png",
  bio: "Covers policy and youth issues.",
  bioHi: "नीति और युवाओं के मुद्दों पर रिपोर्टिंग।",
  title: "Correspondent",
  titleHi: "संवाददाता",
};

const AUTHOR_AMANDEEP = {
  id: "auth-amandeep",
  name: "Amandeep",
  nameHi: "अमनदीप",
  slug: "amandeep",
  avatar: "/brand/logo-app-icon.png",
  bio: "Editorial team.",
  bioHi: "संपादकीय लेखन।",
  title: "Editor-in-Chief",
  titleHi: "प्रधान संपादक",
};

const SAMPLE_HINDI_ARTICLE: Article = {
  id: "art-hi-1",
  slug: "netflix-disney-cinema-discussion",
  title: "Avengers: Doomsday English Fallback Headline",
  excerpt: "English summary.",
  body: ["English paragraph."],
  category: "politiq",
  tag: "Governance",
  tags: ["Governance", "Policy"],
  author: AUTHOR_VANSHIKA,
  coAuthors: [AUTHOR_VANSHIKA, AUTHOR_AMANDEEP],
  authorHi: "वंशिका खोबे",
  publishedAt: "2026-12-12T10:00:00.000Z",
  readTimeMinutes: 4,
  views: 245,
  heroImage: {
    src: "/brand/logo-app-icon.png",
    alt: "प्रमुख चित्र",
    focalPoint: { x: 50, y: 50 },
  },
  thumbnail: {
    src: "/brand/logo-app-icon.png",
    alt: "प्रमुख चित्र",
  },
  isFeatured: false,
  featuredOrder: 0,
  status: "published",
  translations: {
    hi: {
      title: "Avengers: Doomsday और संसद की Governance नीति पर चर्चा",
      standfirst: "फिल्म और नीति के संगम पर युवा दृष्टिकोण।",
      body: "<p>इस रिपोर्ट में प्रमुख मुद्दों का विश्लेषण किया गया है।</p>",
      heroHighlight: "Governance",
      readTimeMinutes: 4,
      status: "ready",
      source: "manual",
    },
  },
};

const RELATED_HINDI_ARTICLE: Article = {
  ...SAMPLE_HINDI_ARTICLE,
  id: "art-hi-2",
  slug: "cinema-ott-trends",
  category: "entertainment-zila",
  tag: "Cinema",
  tags: ["Cinema", "OTT"],
  translations: {
    hi: {
      title: "बॉलीवुड और OTT प्लेटफॉर्म का नया दौर",
      standfirst: "सिनेमा दर्शकों की बदलती पसंद।",
      body: "<p>डिजिटल सिनेमा पर विस्तृत विवरण।</p>",
      readTimeMinutes: 3,
      status: "ready",
      source: "manual",
    },
  },
};

function renderWithHindiProviders(node: ReturnType<typeof createElement>): string {
  return renderToStaticMarkup(
    createElement(SiteSettingsProvider, {
      settings: FALLBACK_PUBLIC_SETTINGS,
      activeCategories: HINDI_CATEGORIES,
      navCategories: HINDI_CATEGORIES,
      children: createElement(LocaleProvider, {
        initialLocale: "hi",
        children: node,
      }),
    })
  );
}

describe("Phase C1-C3: Hindi labels, zero leaked English UI, author dedupe & role removal", () => {
  it("resolves official Hindi category names without typos in dictionary & glossary", () => {
    const hi = getMessages("hi");
    expect(hi.categories.politiq.label).toBe("पॉलिटिक्यू");
    expect(hi.categories["social-samaaj"].label).toBe("सोशल समाज");
    expect(hi.categories["private-patrachaar"].label).toBe("प्राइवेट पत्राचार");
    expect(hi.categories["desi-archive"].label).toBe("देसी आर्काइव");
    expect(hi.categories["entertainment-zila"].label).toBe("एंटरटेनमेंट ज़िला");
    expect(hi.categories["genz-awaaz"].label).toBe("जेनज़ी आवाज़");
    expect(hi.categories["geo-tea"].label).toBe("जियो चाय");
    expect(hi.sections.politiq.title).toBe("पॉलिटिक्यू");
    expect(JSON.stringify(hi)).not.toContain("जिला एनर्टैनमेंट");
  });

  it("transliterates English author names to Devanagari cleanly", () => {
    expect(transliterateAuthorName("Sweta Mishra")).toBe("श्वेता मिश्रा");
    expect(transliterateNameToDevanagari("Vanshika Khobey")).toBe("वंशिका खोबे");
    expect(transliterateAuthorName("Anushka Roy Choudhary")).toBe("अनुष्का रॉय चौधरी");
  });

  it("dedupes primary and co-authors cleanly and formats conjunctions by locale", () => {
    expect(formatAuthorByline(AUTHOR_VANSHIKA, [AUTHOR_VANSHIKA, AUTHOR_VANSHIKA], "hi")).toBe(
      "वंशिका खोबे"
    );
    expect(formatAuthorByline(AUTHOR_VANSHIKA, [AUTHOR_VANSHIKA, AUTHOR_AMANDEEP], "hi")).toBe(
      "वंशिका खोबे और अमनदीप"
    );
    expect(formatAuthorByline(AUTHOR_VANSHIKA, [AUTHOR_VANSHIKA, AUTHOR_AMANDEEP], "en")).toBe(
      "Vanshika Khobey & Amandeep"
    );
  });

  it("renders home, category, article, and author pages in Hindi without leaked English categories, tags, roles, or UI labels", () => {
    const hiMessages = getMessages("hi");

    const homeHtml = renderWithHindiProviders(
      createElement(ArticleSection, {
        id: "latest",
        title: hiMessages.sections.latest.title,
        subtitle: hiMessages.sections.latest.subtitle,
        articles: [SAMPLE_HINDI_ARTICLE, RELATED_HINDI_ARTICLE],
        pillMode: "category",
      })
    );

    const categoryHtml = renderWithHindiProviders(
      createElement(CategoryPageView, {
        category: {
          ...HINDI_CATEGORIES[0]!,
          subTopics: POLITIQ_TAGS,
        },
        articles: [SAMPLE_HINDI_ARTICLE, RELATED_HINDI_ARTICLE],
        total: 2,
        page: 2,
        totalPages: 3,
      })
    );

    const entCategoryHtml = renderWithHindiProviders(
      createElement(CategoryPageView, {
        category: {
          ...HINDI_CATEGORIES[4]!,
          subTopics: ENTERTAINMENT_ZILA_TAGS,
        },
        articles: [RELATED_HINDI_ARTICLE],
        total: 1,
        page: 1,
        totalPages: 1,
      })
    );

    const articleHtml = renderWithHindiProviders(
      createElement(ArticlePageView, {
        article: SAMPLE_HINDI_ARTICLE,
        safeBodyHtml: "<p>English paragraph.</p>",
        toc: [],
        safeBodyHtmlHi: "<p>इस रिपोर्ट में प्रमुख मुद्दों का विश्लेषण किया गया है।</p>",
        tocHi: [],
        initialArticleLang: "hi",
        relatedArticles: [RELATED_HINDI_ARTICLE],
        trendingArticles: [RELATED_HINDI_ARTICLE],
        moreInCategory: [RELATED_HINDI_ARTICLE],
        moreByAuthor: [RELATED_HINDI_ARTICLE],
        adjacent: { prev: RELATED_HINDI_ARTICLE, next: RELATED_HINDI_ARTICLE },
        activeCategories: HINDI_CATEGORIES,
      })
    );

    const authorHtml = renderWithHindiProviders(
      createElement(AuthorArchiveView, {
        author: AUTHOR_VANSHIKA,
        articles: [SAMPLE_HINDI_ARTICLE],
        total: 1,
        page: 1,
        totalPages: 2,
      })
    );

    // Mixed English film/brand titles inside article headline are preserved verbatim
    expect(homeHtml).toContain("Avengers: Doomsday और संसद की Governance नीति पर चर्चा");
    expect(articleHtml).toContain("Avengers: Doomsday और संसद की Governance नीति पर चर्चा");

    // Category labels, tag chips, author names (no duplicate), views & pagination are Hindi
    expect(homeHtml).toContain("पॉलिटिक्यू");
    expect(homeHtml).toContain("एंटरटेनमेंट ज़िला");
    expect(homeHtml).toContain("पढ़ें");
    expect(categoryHtml).toContain("शासन");
    expect(categoryHtml).toContain("संसद");
    expect(categoryHtml).toContain("2 / 2 लेख दिखाए जा रहे हैं");
    expect(categoryHtml).toContain("ताज़ा पहले");
    expect(entCategoryHtml).toContain("एंटरटेनमेंट ज़िला");
    expect(entCategoryHtml).toContain("सिनेमा");
    expect(articleHtml).toContain("वंशिका खोबे और अमनदीप");
    expect(articleHtml).toContain("#शासन");
    expect(articleHtml).toContain("#नीति");
    expect(articleHtml).toContain("व्यूज़");
    expect(authorHtml).toContain("वंशिका खोबे");
    expect(authorHtml).toContain("प्रकाशित खबरें");
    expect(authorHtml).toContain("1 / 1 लेख दिखाए जा रहे हैं");

    // Forbidden English category/tag/role/UI strings anywhere across rendered Hindi HTML
    const combinedHtml = [homeHtml, categoryHtml, entCategoryHtml, articleHtml, authorHtml].join(
      "\n"
    );
    const forbiddenLabels = [
      ">PolitiQ<",
      ">Social Samaaj<",
      ">Private Patrachaar<",
      ">Desi Archive<",
      ">Entertainment Zila<",
      ">GenZ Awaaz<",
      ">Geo Tea<",
      ">जिला एनर्टैनमेंट<",
      ">Governance<",
      ">Parliament<",
      ">Cinema<",
      "#Governance",
      "#Policy",
      ">View all<",
      ">MIN READ<",
      ">Read<",
      "Previous Story",
      "Next Story",
      "Related Stories",
      "Topics:",
      "Page 1 of",
      "Page 2 of",
      ">Previous<",
      ">Next<",
      "Correspondent",
      "Editorial Correspondent",
      "Editor-in-Chief",
      "Khabar By GenZ Staff",
      "संवाददाता",
      "प्रधान संपादक",
      "वंशिका खोबे और वंशिका खोबे",
      "Vanshika Khobey &amp; Vanshika Khobey",
      "Vanshika Khobey",
    ];

    for (const label of forbiddenLabels) {
      expect(combinedHtml).not.toContain(label);
    }
  });
});
