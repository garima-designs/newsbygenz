import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { CATEGORIES } from "@/lib/categories.config";
import { SITE_CONFIG } from "@/lib/site.config";
import type { CategorySlug } from "@/types";

export interface FooterCoverageItem {
  slug: CategorySlug;
  href: `/${CategorySlug}`;
}

/**
 * Config-driven list of the 7 official editorial coverage beats linked in Footer Sections.
 * Maps 1:1 to `CATEGORIES` in `src/lib/categories.config.ts`.
 */
export const FOOTER_COVERAGE_LINKS: readonly FooterCoverageItem[] = CATEGORIES.map((c) => ({
  slug: c.slug,
  href: `/${c.slug}`,
}));

export type FooterSocialId = "instagram" | "facebook" | "x" | "linkedin" | "youtube" | "gmail";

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
  { id: "youtube", href: SITE_CONFIG.youtubeChannelUrl, isExternal: true },
  { id: "gmail", href: `mailto:${SITE_CONFIG.contactEmail}`, isExternal: false },
] as const;

export function getFooterMessages(locale: Locale = "en") {
  return getMessages(locale).footer;
}
