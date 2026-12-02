"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { Container } from "@/components/ui/Container";
import { useMessages } from "@/i18n/context";
import { CATEGORIES } from "@/lib/categories.config";
import { triggerHomeReset } from "@/lib/navigation";
import { SITE_CONFIG } from "@/lib/site.config";
import { CurrentYear } from "./CurrentYear";

export function Footer() {
  const pathname = usePathname();
  const messages = useMessages();
  const legalLinks: ReadonlyArray<{ label: string; href: string }> = [
    { label: messages.footer.about, href: "/about" },
    { label: messages.footer.contact, href: "#contact" },
    { label: messages.footer.privacy, href: "#privacy" },
    { label: messages.footer.terms, href: "#terms" },
  ];

  return (
    <footer className="border-t border-border bg-surface pt-10 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-10">
      <Container className="space-y-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          {/* Brand + Tagline */}
          <div className="space-y-2.5">
            <Link
              href="/"
              onClick={(event) => triggerHomeReset(pathname, event)}
              aria-label={messages.header.homeAria}
              className="inline-flex min-h-11 items-center"
            >
              <Logo variant="horizontal" width={164} darkSurface="glow" />
            </Link>
            <p className="text-body text-muted">{messages.footer.tagline}</p>
          </div>

          {/* Social Placeholders */}
          <div className="flex items-center gap-2.5" aria-label={messages.footer.socialAria}>
            <a
              href="#instagram"
              aria-label="Khabar By GenZ on Instagram"
              className="inline-flex h-11 w-11 items-center justify-center rounded-pill border border-border bg-surface-glass text-text transition-colors hover:border-border-strong hover:bg-surface-glass-strong motion-reduce:transition-none md:h-10 md:w-10"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-4 w-4"
              >
                <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
              </svg>
            </a>

            <a
              href="#youtube"
              aria-label="Khabar By GenZ on YouTube"
              className="inline-flex h-11 w-11 items-center justify-center rounded-pill border border-border bg-surface-glass text-text transition-colors hover:border-border-strong hover:bg-surface-glass-strong motion-reduce:transition-none md:h-10 md:w-10"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-4 w-4"
              >
                <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
                <path d="m10 15 5-3-5-3v6Z" />
              </svg>
            </a>

            <a
              href="#x"
              aria-label="Khabar By GenZ on X"
              className="inline-flex h-11 w-11 items-center justify-center rounded-pill border border-border bg-surface-glass text-text transition-colors hover:border-border-strong hover:bg-surface-glass-strong motion-reduce:transition-none md:h-10 md:w-10"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-4 w-4"
              >
                <path d="M4 4l11.733 16h4.267l-11.733 -16z" />
                <path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772" />
              </svg>
            </a>
          </div>
        </div>

        {/* Category Links */}
        <nav
          aria-label={messages.footer.navAria}
          className="grid grid-cols-2 gap-x-4 gap-y-1 border-t border-border pt-6 md:flex md:flex-wrap md:items-center md:gap-x-6 md:gap-y-2"
        >
          {CATEGORIES.map((category) => (
            <Link
              key={category.id}
              href={`/${category.slug}`}
              className="inline-flex min-h-11 items-center font-heading text-sm font-semibold text-text transition-colors hover:text-brand-red md:min-h-8"
            >
              {messages.categories[category.id]?.label ?? category.label}
            </Link>
          ))}
        </nav>

        {/* Legal & Copyright Row */}
        <div className="flex flex-col items-center gap-3 border-t border-border pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 sm:justify-start">
            {legalLinks.map((item) =>
              item.href.startsWith("/") ? (
                <Link
                  key={item.href}
                  href={item.href}
                  className="inline-flex min-h-11 items-center transition-colors hover:text-text sm:min-h-6"
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.href}
                  href={item.href}
                  className="inline-flex min-h-11 items-center transition-colors hover:text-text sm:min-h-6"
                >
                  {item.label}
                </a>
              )
            )}
          </div>
          <p className="text-center sm:text-left">
            &copy; <CurrentYear /> {SITE_CONFIG.name}. {messages.footer.rightsReserved}
          </p>
        </div>
      </Container>
    </footer>
  );
}
