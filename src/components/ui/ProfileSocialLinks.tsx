import { Mail } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PublicSocialLinksData {
  instagram?: string;
  x?: string;
  linkedin?: string;
  facebook?: string;
}

interface ProfileSocialLinksProps {
  name: string;
  socials?: PublicSocialLinksData;
  publicEmail?: string;
  className?: string;
}

function normalizeHttpUrl(raw?: string): string {
  const clean = typeof raw === "string" ? raw.trim() : "";
  if (!clean) return "";
  if (/^https?:\/\//i.test(clean)) return clean;
  return "";
}

function normalizeEmail(raw?: string): string {
  const clean = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!clean) return "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) ? clean : "";
}

export function ProfileSocialLinks({
  name,
  socials,
  publicEmail,
  className,
}: ProfileSocialLinksProps) {
  const instagram = normalizeHttpUrl(socials?.instagram);
  const x = normalizeHttpUrl(socials?.x);
  const linkedin = normalizeHttpUrl(socials?.linkedin);
  const facebook = normalizeHttpUrl(socials?.facebook);
  const email = normalizeEmail(publicEmail);

  const items: Array<{
    key: string;
    label: string;
    href: string;
    external: boolean;
  }> = [];

  if (instagram) {
    items.push({
      key: "instagram",
      label: `${name} on Instagram`,
      href: instagram,
      external: true,
    });
  }
  if (x) {
    items.push({ key: "x", label: `${name} on X`, href: x, external: true });
  }
  if (linkedin) {
    items.push({ key: "linkedin", label: `${name} on LinkedIn`, href: linkedin, external: true });
  }
  if (facebook) {
    items.push({ key: "facebook", label: `${name} on Facebook`, href: facebook, external: true });
  }
  if (email) {
    items.push({
      key: "email",
      label: `Email ${name}`,
      href: `mailto:${email}`,
      external: false,
    });
  }

  if (items.length === 0) return null;

  return (
    <ul
      aria-label={`${name} social and contact links`}
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      {items.map((item) => (
        <li key={item.key}>
          <a
            href={item.href}
            aria-label={item.label}
            title={item.label}
            target={item.external ? "_blank" : undefined}
            rel={item.external ? "noopener noreferrer" : undefined}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-[var(--text-secondary)] transition-[background-color,border-color,color] duration-150 hover:border-border-strong hover:bg-[var(--surface-card-hover)] hover:text-brand-blue focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {item.key === "instagram" && (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.85}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-4 w-4"
              >
                <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
              </svg>
            )}
            {item.key === "x" && (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.9}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-4 w-4"
              >
                <path d="M4 4l11.733 16h4.267l-11.733 -16z" />
                <path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772" />
              </svg>
            )}
            {item.key === "linkedin" && (
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-4 w-4">
                <path d="M5.4 3.5a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2ZM3.6 9.3h3.6V20H3.6V9.3Zm5.9 0H13v1.5h.1c.5-.9 1.7-1.8 3.5-1.8 3.7 0 4.4 2.4 4.4 5.6V20h-3.6v-4.8c0-1.2 0-2.7-1.6-2.7s-1.9 1.3-1.9 2.6V20h-3.6V9.3Z" />
              </svg>
            )}
            {item.key === "facebook" && (
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-4 w-4">
                <path d="M13.5 21v-8.2h2.7l.4-3.2h-3.1V7.5c0-.9.3-1.6 1.6-1.6h1.7V3c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.2h2.8V21h3.4Z" />
              </svg>
            )}
            {item.key === "email" && <Mail aria-hidden="true" className="h-4 w-4" />}
          </a>
        </li>
      ))}
    </ul>
  );
}
