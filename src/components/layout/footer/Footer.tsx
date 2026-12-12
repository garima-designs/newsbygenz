import Link from "next/link";
import { CurrentYear } from "@/components/layout/CurrentYear";
import { FOOTER_COVERAGE_LINKS } from "@/components/layout/footer/footer.config";
import { FooterBrand } from "@/components/layout/footer/FooterBrand";
import { FooterColumn } from "@/components/layout/footer/FooterColumn";
import { SocialLinks } from "@/components/layout/footer/SocialLinks";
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
 * Editorial 4-column footer matching `docs/design-reference/footer-reference.png`
 * across Light and Dark site themes, collapsing to 2 columns on tablet and 1 column on mobile.
 */
export function Footer({ locale = "en", siteSettings, navCategories }: FooterProps) {
  const messages = getMessages(locale);
  const { footer, header } = messages;
  const brandName = siteSettings?.siteName?.trim() || SITE_CONFIG.name;

  const activeFooterCategories =
    navCategories && navCategories.length > 0
      ? navCategories.filter((c) => c.showInNav !== false)
      : CATEGORIES;

  const coverageLinks =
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

  const defaultBottomLinks: ReadonlyArray<{ label: string; href: string }> = [
    { label: footer.about, href: "/about" },
    { label: footer.contact, href: "/contact" },
    { label: footer.privacy, href: "/privacy" },
    { label: footer.terms, href: "/terms" },
  ];

  const customBottomLinks =
    siteSettings?.footerLinks && siteSettings.footerLinks.length > 0
      ? siteSettings.footerLinks.filter((l) => l.label.trim() && l.href.trim())
      : null;

  const bottomLinks = customBottomLinks ?? defaultBottomLinks;

  return (
    <footer className="border-t border-footer-border bg-footer-bg pt-12 pb-[max(2.5rem,env(safe-area-inset-bottom))] text-footer-text md:pb-10 lg:pt-14 [&_a:focus-visible]:outline-footer-hover">
      <Container>
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.35fr_1.15fr_0.95fr_0.8fr] lg:gap-8">
          <FooterBrand homeAria={header.homeAria} description={footer.description} />

          <FooterColumn
            title={footer.coverageHeading}
            navAria={footer.navAria}
            links={coverageLinks}
          />

          <SocialLinks
            heading={footer.contactHeading}
            socialAria={footer.socialAria}
            labels={footer.socials}
            careerLabel={footer.career}
            socialOverrides={{
              instagram: siteSettings?.socialLinks.instagram,
              facebook: siteSettings?.socialLinks.facebook,
              x: siteSettings?.socialLinks.x,
              linkedin: siteSettings?.socialLinks.linkedin,
            }}
            contactEmail={siteSettings?.contactEmail}
            siteName={brandName}
          />

          {/* Col 4: Tips for Us & Staff heading-links */}
          <div className="flex flex-col items-start gap-6">
            <Link href="/tips" className="group inline-flex min-h-11 flex-col justify-center">
              <span className="font-heading text-[24px] leading-tight font-bold tracking-tight text-footer-text transition-colors group-hover:text-footer-hover motion-reduce:transition-none lg:text-[28px]">
                {footer.tipsForUs}
              </span>
              <span
                aria-hidden="true"
                className="mt-1.5 block h-[3.5px] w-14 rounded-full bg-footer-underline"
              />
            </Link>

            <Link href="/staff" className="group inline-flex min-h-11 flex-col justify-center">
              <span className="font-heading text-[24px] leading-tight font-bold tracking-tight text-footer-text transition-colors group-hover:text-footer-hover motion-reduce:transition-none lg:text-[28px]">
                {footer.staff}
              </span>
              <span
                aria-hidden="true"
                className="mt-1.5 block h-[3.5px] w-14 rounded-full bg-footer-underline"
              />
            </Link>
          </div>
        </div>

        {/* Bottom 1px divider & centered copyright + compact legal links */}
        <div className="mt-10 border-t border-footer-border pt-6 text-center text-xs text-footer-muted">
          <p className="text-[13px] font-medium text-footer-text/95">
            &copy; <CurrentYear /> {brandName}. {footer.rightsReserved}
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
            {bottomLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex min-h-11 items-center text-footer-muted transition-colors hover:text-footer-hover motion-reduce:transition-none md:min-h-7"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </Container>
    </footer>
  );
}
