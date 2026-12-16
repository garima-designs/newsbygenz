"use client";

import Link from "next/link";
import { CurrentYear } from "@/components/layout/CurrentYear";
import { FOOTER_COVERAGE_LINKS } from "@/components/layout/footer/footer.config";
import { FooterBrand } from "@/components/layout/footer/FooterBrand";
import { FooterColumn } from "@/components/layout/footer/FooterColumn";
import { FooterStayUpdated } from "@/components/layout/footer/FooterStayUpdated";
import { Container } from "@/components/ui/Container";
import type { Locale } from "@/i18n/config";
import { useLocale } from "@/i18n/context";
import { getMessages } from "@/i18n/messages";
import { CATEGORIES, resolveCategoryDisplayName } from "@/lib/categories.config";
import { SITE_CONFIG } from "@/lib/site.config";
import type { CategoryConfig } from "@/types";
import type { SiteSettingsDto } from "@/types/settings";

interface FooterClientProps {
  initialLocale: Locale;
  siteSettings?: SiteSettingsDto;
  navCategories?: CategoryConfig[];
}

export function FooterClient({ initialLocale, siteSettings, navCategories }: FooterClientProps) {
  const { inProvider, locale: contextLocale } = useLocale();
  const locale = inProvider ? contextLocale : initialLocale;
  const messages = getMessages(locale);
  const { footer, header } = messages;
  const brandName = siteSettings?.siteName?.trim() || SITE_CONFIG.name;
  const resolvedTagline =
    locale === "en" && siteSettings?.tagline?.trim()
      ? siteSettings.tagline.trim()
      : footer.brandTagline;

  const activeFooterCategories =
    navCategories && navCategories.length > 0
      ? navCategories.filter((c) => c.showInNav !== false)
      : CATEGORIES;

  const sectionLinks =
    activeFooterCategories.length > 0
      ? activeFooterCategories.map((cat) => ({
          href: `/${cat.slug}`,
          label: resolveCategoryDisplayName(
            cat.slug,
            locale,
            activeFooterCategories,
            messages.categories
          ),
        }))
      : FOOTER_COVERAGE_LINKS.map((item) => ({
          href: item.href,
          label: resolveCategoryDisplayName(item.slug, locale, CATEGORIES, messages.categories),
        }));

  const discoverLinks = [
    { href: "/latest", label: footer.latestNews },
    { href: "/shows", label: footer.shows },
    { href: "/originals", label: footer.originals },
    { href: "/saved", label: footer.savedArticles },
  ];

  const brandLinks = [
    { href: "/about", label: footer.aboutUs },
    { href: "/our-team", label: footer.staff },
    { href: "/careers", label: footer.career },
    { href: "/tips", label: footer.tipsForUs },
    { href: "/contact", label: footer.contact },
  ];

  return (
    <footer className="border-t border-footer-border bg-footer-bg pt-[var(--space-12)] pb-[max(var(--space-8),env(safe-area-inset-bottom))] text-footer-text [&_a:focus-visible]:outline-footer-hover">
      <Container>
        {/* Tier A: Full-Width Newsletter Subscription Strip */}
        <FooterStayUpdated
          subscribeText={siteSettings?.subscribeText}
          subscribeUrl={siteSettings?.subscribeUrl}
        />

        {/* Tier B: 4 Balanced Content Columns (Brand | News Sections | Discover | Khabar By GenZ) */}
        <div className="grid grid-cols-1 gap-x-6 gap-y-8 min-[360px]:grid-cols-2 sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_0.85fr_0.95fr] lg:gap-10">
          <FooterBrand
            homeAria={header.homeAria}
            tagline={resolvedTagline}
            logoLightUrl={siteSettings?.logoLightUrl}
            logoDarkUrl={siteSettings?.logoDarkUrl}
            socialAria={footer.socialAria}
            socialLabels={footer.socials}
            socialOverrides={{
              instagram: siteSettings?.socialLinks.instagram,
              facebook: siteSettings?.socialLinks.facebook,
              x: siteSettings?.socialLinks.x,
              linkedin: siteSettings?.socialLinks.linkedin,
              youtube: siteSettings?.socialLinks.youtube,
            }}
            contactEmail={siteSettings?.contactEmail}
            siteName={brandName}
          />

          <FooterColumn
            title={footer.newsSectionsHeading}
            navAria={footer.navAria}
            links={sectionLinks}
          />

          <FooterColumn
            title={footer.discoverHeading}
            navAria={footer.discoverHeading}
            links={discoverLinks}
          />

          <FooterColumn
            title={footer.brandHeading}
            navAria={footer.brandHeading}
            links={brandLinks}
          />
        </div>

        {/* Tier C: Subtle Divider + Aligned Copyright & Legal Bar */}
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-footer-border pt-6 text-center sm:flex-row sm:text-left">
          <p className="text-[13px] font-medium text-footer-muted">
            &copy; <CurrentYear /> {brandName}. {footer.rightsReserved}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-5 text-[13px] font-medium text-footer-muted">
            <Link
              href="/privacy"
              className="link-underline inline-flex min-h-8 items-center transition-colors hover:text-footer-hover motion-reduce:transition-none"
            >
              {footer.privacy}
            </Link>
            <Link
              href="/terms"
              className="link-underline inline-flex min-h-8 items-center transition-colors hover:text-footer-hover motion-reduce:transition-none"
            >
              {footer.terms}
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
