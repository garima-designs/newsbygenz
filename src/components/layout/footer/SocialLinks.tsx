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
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={shared}>
          <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46A2.75 2.75 0 0 0 2.42 7.2 28.8 28.8 0 0 0 2 12c0 1.63.14 3.25.42 4.81a2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95c.28-1.56.42-3.18.42-4.81s-.14-3.25-.42-4.81ZM10 15.2V8.8l5.5 3.2-5.5 3.2Z" />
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
  socialAria: string;
  labels: Record<FooterSocialId, string>;
  socialOverrides?: Partial<Record<FooterSocialId, string>>;
  contactEmail?: string;
  siteName?: string;
}

export function SocialLinks({
  socialAria,
  labels,
  socialOverrides,
  contactEmail,
  siteName = SITE_CONFIG.name,
}: SocialLinksProps) {
  const email = contactEmail?.trim() || SITE_CONFIG.contactEmail;
  const visibleItems = FOOTER_SOCIAL_ITEMS.filter((item) => {
    if (item.id === "gmail") return Boolean(email);
    const url = (socialOverrides?.[item.id]?.trim() || item.href).trim();
    return Boolean(url && /^https?:\/\//i.test(url));
  });

  return (
    <div className="space-y-3.5">
      <ul aria-label={socialAria} className="flex flex-wrap items-center gap-2">
        {visibleItems
          .filter((i) => i.id !== "gmail")
          .map((item) => {
            const label = labels[item.id];
            const href = socialOverrides?.[item.id]?.trim() || item.href;
            return (
              <li key={item.id}>
                <a
                  href={href}
                  aria-label={`${siteName} — ${label}`}
                  title={label}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-press inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] border border-footer-border bg-footer-panel text-footer-text transition-colors hover:border-footer-hover hover:text-footer-hover motion-reduce:transition-none"
                >
                  <SocialIcon id={item.id} />
                </a>
              </li>
            );
          })}
      </ul>

      {email && (
        <a
          href={`mailto:${email}`}
          className="link-underline inline-flex w-fit flex-nowrap items-center gap-2 font-sans text-sm font-medium whitespace-nowrap text-footer-muted transition-colors hover:text-footer-hover motion-reduce:transition-none md:min-h-8"
        >
          <SocialIcon id="gmail" />
          <span>{email}</span>
        </a>
      )}
    </div>
  );
}
