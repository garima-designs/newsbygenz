import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { AboutBanner } from "@/features/about/AboutBanner";
import type { AboutPortraitAssets, AboutPortraitKey } from "@/features/about/AboutDecorations";
import { AboutBreadcrumbBar, AboutPageView } from "@/features/about/AboutPageView";
import { getMessages } from "@/i18n/messages";

const enMessages = getMessages("en");

export const metadata: Metadata = {
  title: enMessages.about.metaTitle,
  description: enMessages.about.metaDescription,
};

const PORTRAIT_KEYS: readonly AboutPortraitKey[] = [
  "people-group",
  "person-mic",
  "person-pen",
  "person-camera",
];

/**
 * Prefers transparent PNGs in `public/about/` when provided by a designer,
 * seamlessly falling back to extracted transparent WebP assets.
 */
function resolveAboutPortraitAssets(): AboutPortraitAssets {
  const result = {} as AboutPortraitAssets;
  const aboutDir = path.join(process.cwd(), "public", "about");

  for (const key of PORTRAIT_KEYS) {
    const pngPath = path.join(aboutDir, `${key}.png`);
    result[key] = fs.existsSync(pngPath) ? `/about/${key}.png` : `/about/${key}.webp`;
  }

  return result;
}

export default function AboutPage() {
  const portraitAssets = resolveAboutPortraitAssets();

  return (
    <>
      <AboutBreadcrumbBar />
      <div className="brand-dark bg-bg text-text">
        <AboutBanner />
        <AboutPageView portraitAssets={portraitAssets} />
      </div>
    </>
  );
}
