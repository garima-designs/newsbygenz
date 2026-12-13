"use client";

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
    locale === "en" && siteSettings?.tagline?.trim() ? siteSettings.tagline.trim() : footer.tagline;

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

  const companyLinks = [
    { href: "/about", label: footer.about },
    { href: "/careers", label: footer.career },
    { href: "/staff", label: footer.staff },
    { href: "/contact", label: footer.contact },
    { href: "/tips", label: footer.tipsForUs },
    { href: "/privacy", label: footer.privacy },
    { href: "/terms", label: footer.terms },
  ];

  return (
    <footer className="border-t border-footer-border bg-footer-bg pt-[var(--space-12)] pb-[max(var(--space-8),env(safe-area-inset-bottom))] text-footer-text [&_a:focus-visible]:outline-footer-hover">
      <Container>
        <div className="grid gap-[var(--space-8)] sm:grid-cols-2 lg:grid-cols-[1.35fr_0.9fr_0.9fr_1.2fr] lg:gap-[var(--space-8)]">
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
            title={footer.sectionsHeading}
            navAria={footer.navAria}
            links={sectionLinks}
          />

          <FooterColumn
            title={footer.companyHeading}
            navAria={footer.companyHeading}
            links={companyLinks}
          />

          <FooterStayUpdated
            subscribeText={siteSettings?.subscribeText}
            subscribeUrl={siteSettings?.subscribeUrl}
          />
        </div>

        <div className="mt-[var(--space-8)] border-t border-footer-border pt-[var(--space-6)] text-center">
          <p className="text-[13px] font-medium text-footer-muted">
            &copy; <CurrentYear /> {brandName}. {footer.rightsReserved}
          </p>
        </div>
      </Container>
    </footer>
  );
}
