import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { SocialLinks } from "@/components/layout/footer/SocialLinks";
import type { FooterSocialId } from "@/components/layout/footer/footer.config";

interface FooterBrandProps {
  homeAria: string;
  tagline: string;
  logoLightUrl?: string;
  logoDarkUrl?: string;
  socialAria: string;
  socialLabels: Record<FooterSocialId, string>;
  socialOverrides?: Partial<Record<FooterSocialId, string>>;
  contactEmail?: string;
  siteName?: string;
}

export function FooterBrand({
  homeAria,
  tagline,
  logoLightUrl,
  logoDarkUrl,
  socialAria,
  socialLabels,
  socialOverrides,
  contactEmail,
  siteName,
}: FooterBrandProps) {
  return (
    <div className="col-span-full space-y-4 sm:col-span-1">
      <Link href="/" aria-label={homeAria} className="inline-flex min-h-11 items-center">
        <Logo
          variant="horizontal"
          width={190}
          darkSurface="none"
          customSrc={logoLightUrl}
          customDarkSrc={logoDarkUrl}
        />
      </Link>
      <p className="max-w-xs font-sans text-sm leading-relaxed text-footer-muted">{tagline}</p>
      <SocialLinks
        socialAria={socialAria}
        labels={socialLabels}
        socialOverrides={socialOverrides}
        contactEmail={contactEmail}
        siteName={siteName}
      />
    </div>
  );
}
