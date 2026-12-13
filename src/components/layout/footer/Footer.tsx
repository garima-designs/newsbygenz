import { FooterClient } from "@/components/layout/footer/FooterClient";
import type { Locale } from "@/i18n/config";
import type { CategoryConfig } from "@/types";
import type { SiteSettingsDto } from "@/types/settings";

interface FooterProps {
  locale?: Locale;
  siteSettings?: SiteSettingsDto;
  navCategories?: CategoryConfig[];
}

/**
 * Theme-aware editorial 4-column footer:
 * - Soft light surface in Light mode, deep navy in Dark mode
 * - Columns: Brand (logo + tagline + socials/email), Sections (7 beats), Company, Stay Updated
 * - Bottom bar: Copyright left; Privacy, Terms, Language toggle, and Back to top right
 */
export function Footer({ locale = "en", siteSettings, navCategories }: FooterProps) {
  return (
    <FooterClient
      initialLocale={locale}
      siteSettings={siteSettings}
      navCategories={navCategories}
    />
  );
}
