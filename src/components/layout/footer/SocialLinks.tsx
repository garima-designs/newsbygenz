import Link from "next/link";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { FOOTER_SOCIAL_ITEMS, type FooterSocialId } from "@/components/layout/footer/footer.config";
import { SITE_CONFIG } from "@/lib/site.config";

function SocialIcon({ id }: { id: FooterSocialId }) {
  const shared = "h-[18px] w-[18px] shrink-0 text-current";

  switch (id) {
    case "instagram":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={shared}
        >
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={shared}>
          <path d="M13.5 21v-8.2h2.7l.4-3.2h-3.1V7.5c0-.9.3-1.6 1.6-1.6h1.7V3c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.2h2.8V21h3.4Z" />
        </svg>
      );
    case "x":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={shared}
        >
          <path d="M4 4l11.733 16h4.267l-11.733 -16z" />
          <path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772" />
        </svg>
      );
    case "linkedin":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={shared}>
          <path d="M5.4 3.5a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2ZM3.6 9.3h3.6V20H3.6V9.3Zm5.9 0H13v1.5h.1c.5-.9 1.7-1.8 3.5-1.8 3.7 0 4.4 2.4 4.4 5.6V20h-3.6v-4.8c0-1.2 0-2.7-1.6-2.7s-1.9 1.3-1.9 2.6V20h-3.6V9.3Z" />
        </svg>
      );
    case "gmail":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={shared}
        >
          <rect width="20" height="16" x="2" y="4" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
      );
  }
}

interface SocialLinksProps {
  heading: string;
  socialAria: string;
  labels: Record<FooterSocialId, string>;
  careerLabel: string;
  socialOverrides?: Partial<Record<FooterSocialId, string>>;
  contactEmail?: string;
  siteName?: string;
}

export function SocialLinks({
  heading,
  socialAria,
  labels,
  careerLabel,
  socialOverrides,
  contactEmail,
  siteName = SITE_CONFIG.name,
}: SocialLinksProps) {
  const email = contactEmail?.trim() || SITE_CONFIG.contactEmail;
  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <SectionTitle
          as="h2"
          variant="heading"
          title={heading}
          headingClassName="text-[24px] lg:text-[28px] !text-footer-text"
          underlineClassName="h-[3.5px] w-14 mt-1.5 bg-footer-underline"
        />
        <ul
          aria-label={socialAria}
          className="flex flex-wrap gap-x-5 gap-y-1 sm:flex-col sm:gap-0.5"
        >
          {FOOTER_SOCIAL_ITEMS.map((item) => {
            const label = labels[item.id];
            const href =
              item.id === "gmail"
                ? `mailto:${email}`
                : socialOverrides?.[item.id]?.trim() || item.href;
            const ariaLabel = item.isExternal ? `${siteName} — ${label}` : `${label} (${email})`;

            return (
              <li key={item.id}>
                <a
                  href={href}
                  aria-label={ariaLabel}
                  target={item.isExternal ? "_blank" : undefined}
                  rel={item.isExternal ? "noopener noreferrer" : undefined}
                  className="inline-flex min-h-11 items-center gap-3 font-sans text-[15px] font-medium text-footer-muted transition-colors hover:text-footer-hover motion-reduce:transition-none sm:min-h-8"
                >
                  <SocialIcon id={item.id} />
                  <span>{label}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <Link href="/careers" className="group inline-flex min-h-11 flex-col justify-center">
          <span className="font-heading text-[22px] leading-tight font-bold tracking-tight text-footer-text transition-colors group-hover:text-footer-hover motion-reduce:transition-none lg:text-[24px]">
            {careerLabel}
          </span>
          <span
            aria-hidden="true"
            className="mt-1.5 block h-[3.5px] w-12 rounded-full bg-footer-underline"
          />
        </Link>
      </div>
    </div>
  );
}
