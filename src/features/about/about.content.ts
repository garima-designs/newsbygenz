import fs from "node:fs";
import path from "node:path";
import type { Locale } from "@/i18n/config";
import { getMessages, type Messages } from "@/i18n/messages";

export type AboutValueId = "credible" | "curious" | "youth-first" | "no-cap";

export type AboutAssetKey =
  "people-group" | "person-mic" | "person-pen" | "person-camera" | "values-megaphone";

export type AboutPortraitAssets = Record<AboutAssetKey, string>;

export const DEFAULT_ABOUT_ASSETS: AboutPortraitAssets = {
  "people-group": "/about/people-group.webp",
  "person-mic": "/about/person-mic.webp",
  "person-pen": "/about/person-pen.webp",
  "person-camera": "/about/person-camera.webp",
  "values-megaphone": "/about/values-megaphone.webp",
};

const ASSET_KEYS: readonly AboutAssetKey[] = [
  "people-group",
  "person-mic",
  "person-pen",
  "person-camera",
  "values-megaphone",
];

/**
 * Prefers transparent PNGs in `public/about/` when supplied by a designer,
 * cleanly falling back to the extracted WebP cutouts.
 */
export function resolveAboutAssets(): AboutPortraitAssets {
  const result = {} as AboutPortraitAssets;
  const aboutDir = path.join(process.cwd(), "public", "about");

  for (const key of ASSET_KEYS) {
    const pngPath = path.join(aboutDir, `${key}.png`);
    result[key] = fs.existsSync(pngPath) ? `/about/${key}.png` : `/about/${key}.webp`;
  }

  return result;
}

export type AboutContent = Messages["about"];

export function getAboutContent(locale: Locale = "en"): AboutContent {
  return getMessages(locale).about;
}
