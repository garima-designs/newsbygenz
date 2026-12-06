import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { SITE_CONFIG } from "@/lib/site.config";
import type { CategorySlug } from "@/types";

export interface FooterCoverageItem {
  slug: CategorySlug;
  href: `/${CategorySlug}`;
}

/**
 * Config-driven list of all 7 editorial coverage beats linked in Footer Col 2.
 * Maps 1:1 to `CategorySlug` entries in `src/lib/categories.config.ts`.
 */
export const FOOTER_COVERAGE_LINKS: readonly FooterCoverageItem[] = [
  { slug: "politiq", href: "/politiq" },
  { slug: "genz", href: "/genz" },
  { slug: "samajik-vibe", href: "/samajik-vibe" },
  { slug: "hisaab-kitaab", href: "/hisaab-kitaab" },
  { slug: "virasaat", href: "/virasaat" },
  { slug: "sports-zila", href: "/sports-zila" },
  { slug: "hustle", href: "/hustle" },
] as const;

export type FooterSocialId = "instagram" | "facebook" | "x" | "linkedin" | "gmail";

export interface FooterSocialItem {
  id: FooterSocialId;
  href: string;
  isExternal: boolean;
}

export const FOOTER_SOCIAL_ITEMS: readonly FooterSocialItem[] = [
  { id: "instagram", href: SITE_CONFIG.instagramUrl, isExternal: true },
  { id: "facebook", href: SITE_CONFIG.facebookUrl, isExternal: true },
  { id: "x", href: SITE_CONFIG.xUrl, isExternal: true },
  { id: "linkedin", href: SITE_CONFIG.linkedinUrl, isExternal: true },
  { id: "gmail", href: `mailto:${SITE_CONFIG.contactEmail}`, isExternal: false },
] as const;

export function getFooterMessages(locale: Locale = "en") {
  return getMessages(locale).footer;
}
