"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Container } from "@/components/ui/Container";
import { HomeIcon } from "@/components/ui/HomeIcon";
import { getPillClassName } from "@/components/ui/Pill";
import { useLocale, useMessages } from "@/i18n/context";
import { CATEGORIES, resolveCategoryDisplayName } from "@/lib/categories.config";

export default function NotFoundPage() {
  const { locale } = useLocale();
  const messages = useMessages();
  const { navCategories } = useSiteSettings();
  const items = navCategories && navCategories.length > 0 ? navCategories : CATEGORIES;

  return (
    <Container as="section" className="py-14 md:py-20">
      <div className="mx-auto max-w-2xl rounded-card border border-border bg-surface p-8 text-center shadow-card md:p-12">
        <div className="mb-5 flex justify-center">
          <Logo variant="horizontal" width={104} priority />
        </div>
        <span className="inline-flex rounded-pill bg-pill-red-bg px-4 py-1 font-heading text-xs font-bold tracking-[0.08em] text-pill-red-text uppercase">
          {messages.errors.notFoundCode}
        </span>

        <h1 className="text-section-title mt-4 text-[var(--heading)]">
          {messages.errors.notFoundTitle}
        </h1>
        <div className="mx-auto mt-2.5 h-1 w-14 rounded-full bg-brand-red" />

        <p className="text-body mx-auto mt-4 max-w-lg text-[var(--text-secondary)]">
          {messages.errors.notFoundMessage}
        </p>

        <div className="mt-7 flex justify-center">
          <Link href="/" className={getPillClassName("blue", "md", "h-11 gap-2 px-7 font-bold")}>
            <HomeIcon className="h-4 w-4 shrink-0" />
            <span>{messages.errors.goToHome}</span>
          </Link>
        </div>

        <nav
          aria-label={messages.footer.navAria}
          className="mt-8 flex flex-wrap items-center justify-center gap-2 border-t border-border pt-6"
        >
          {items.map((category) => (
            <Link
              key={category.slug}
              href={`/${category.slug}`}
              className={getPillClassName("glass", "sm", "min-h-9")}
            >
              {resolveCategoryDisplayName(category.slug, locale, items, messages.categories)}
            </Link>
          ))}
        </nav>
      </div>
    </Container>
  );
}
