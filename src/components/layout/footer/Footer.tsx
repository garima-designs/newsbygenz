import Link from "next/link";
import { CurrentYear } from "@/components/layout/CurrentYear";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { FOOTER_COVERAGE_LINKS } from "@/components/layout/footer/footer.config";
import { FooterBrand } from "@/components/layout/footer/FooterBrand";
import { FooterColumn } from "@/components/layout/footer/FooterColumn";
import {
  FooterBackToTopButton,
  FooterStayUpdated,
} from "@/components/layout/footer/FooterStayUpdated";
import { Container } from "@/components/ui/Container";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { CATEGORIES, resolveCategoryDisplayName } from "@/lib/categories.config";
import { SITE_CONFIG } from "@/lib/site.config";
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
  const messages = getMessages(locale);
  const { footer, header, nav } = messages;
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
  ];

  return (
    <footer className="border-t border-footer-border bg-footer-bg pt-[var(--space-12)] pb-[max(var(--space-8),env(safe-area-inset-bottom))] text-footer-text [&_a:focus-visible]:outline-footer-hover">
      <Container>
        <div className="grid gap-[var(--space-8)] sm:grid-cols-2 lg:grid-cols-[1.35fr_0.9fr_0.85fr_1.2fr] lg:gap-[var(--space-8)]">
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

        <div className="mt-[var(--space-8)] flex flex-col gap-[var(--space-4)] border-t border-footer-border pt-[var(--space-6)] text-xs text-footer-muted md:flex-row md:items-center md:justify-between">
          <p className="text-[13px] font-medium text-footer-text">
            &copy; <CurrentYear /> {brandName}. {footer.rightsReserved}
          </p>

          <div className="flex flex-wrap items-center gap-x-[var(--space-4)] gap-y-[var(--space-2)]">
            <Link
              href="/privacy"
              className="link-underline inline-flex min-h-10 items-center text-[13px] font-medium text-footer-muted transition-colors hover:text-footer-hover motion-reduce:transition-none md:min-h-8"
            >
              {footer.privacy}
            </Link>
            <Link
              href="/terms"
              className="link-underline inline-flex min-h-10 items-center text-[13px] font-medium text-footer-muted transition-colors hover:text-footer-hover motion-reduce:transition-none md:min-h-8"
            >
              {footer.terms}
            </Link>
            <LanguageSwitcher
              testId="footer-language-switcher"
              className="h-9 min-w-[108px] border-footer-border bg-bg/10"
            />
            <FooterBackToTopButton label={nav.backToTop} />
          </div>
        </div>
      </Container>
    </footer>
  );
}
