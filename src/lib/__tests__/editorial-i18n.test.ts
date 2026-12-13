import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { computeReadTimeMinutes } from "@/lib/editorial";
import { filterArticlesByQuery } from "@/features/search/search.utils";
import type { Article } from "@/types";

function walkSourceFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__" || entry.name === "node_modules") continue;
      walkSourceFiles(full, acc);
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
}

describe("Phase 3: Bilingual editorial helpers & manual-only guarantee", () => {
  it("computes reading time at 200 WPM for English and 160 WPM for Hindi", () => {
    const words480 = Array.from({ length: 480 }, (_, i) => `word${i}`).join(" ");
    expect(computeReadTimeMinutes(`<p>${words480}</p>`, "en")).toBe(3); // 480 / 200 = 2.4 -> 3
    expect(computeReadTimeMinutes(`<p>${words480}</p>`, "hi")).toBe(3); // 480 / 160 = 3

    const words350 = Array.from({ length: 350 }, () => "शब्द").join(" ");
    expect(computeReadTimeMinutes(`<p>${words350}</p>`, "en")).toBe(2); // 350 / 200 = 1.75 -> 2
    expect(computeReadTimeMinutes(`<p>${words350}</p>`, "hi")).toBe(3); // 350 / 160 = 2.18 -> 3
  });

  it("indexes and searches both English and manual Hindi translation content", () => {
    const base: Article = {
      id: "search-bi-1",
      slug: "bilingual-budget-analysis",
      title: "Union Youth Budget Breakdown",
      excerpt: "Understanding education and skill funding.",
      body: ["Detailed breakdown of central scholarships."],
      category: "hisaab-kitaab",
      tag: "Budget",
      author: { name: "Khabar Desk", avatar: "/brand/logo-app-icon.png" },
      readTimeMinutes: 3,
      publishedAt: "2026-12-10T08:00:00.000Z",
      heroImage: { src: "/brand/logo-app-icon.png", alt: "Budget", focalPoint: { x: 50, y: 50 } },
      thumbnail: { src: "/brand/logo-app-icon.png", alt: "Budget" },
      isFeatured: false,
      featuredOrder: 0,
      status: "published",
      translations: {
        hi: {
          title: "केंद्रीय युवा बजट विश्लेषण",
          standfirst: "शिक्षा और कौशल विकास आवंटन का पूरा लेखा-जोखा।",
          body: "<p>छात्रवृत्ति और डिजिटल प्रशिक्षण फंड का विस्तृत विवरण।</p>",
        },
      },
    };

    expect(filterArticlesByQuery([base], "scholarship")).toHaveLength(1);
    expect(filterArticlesByQuery([base], "छात्रवृत्ति")).toHaveLength(1);
    expect(filterArticlesByQuery([base], "केंद्रीय युवा")).toHaveLength(1);
    expect(filterArticlesByQuery([base], "असंबंधितशब्द")).toHaveLength(0);
  });

  it("isolates machine translation API integrations exclusively inside src/server/services/translation/", () => {
    const srcRoot = path.join(process.cwd(), "src");
    const allowedDir = path.join(srcRoot, "server", "services", "translation");
    const files = walkSourceFiles(srcRoot);
    const forbiddenPatterns = [
      /translate\.googleapis\.com/i,
      /translation\.googleapis\.com/i,
      /api-free\.deepl\.com/i,
      /api\.deepl\.com/i,
      /api\.cognitive\.microsofttranslator\.com/i,
      /libretranslate/i,
      /google\.translate\.TranslateElement/i,
    ];

    for (const file of files) {
      const normalized = path.normalize(file);
      if (normalized.startsWith(allowedDir + path.sep)) continue;
      const content = fs.readFileSync(file, "utf8");
      for (const pattern of forbiddenPatterns) {
        expect(
          content,
          `Unexpected translation pattern outside translation service in ${file}`
        ).not.toMatch(pattern);
      }
    }
  });
});
