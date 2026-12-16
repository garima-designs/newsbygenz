import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { SectionTitle } from "@/components/ui/SectionTitle";
import type { AboutContent } from "@/features/about/about.content";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import type { CategoryConfig } from "@/types";

interface AboutCoverageOverviewProps {
  overview: AboutContent["overview"];
  categories: readonly CategoryConfig[];
  locale: Locale;
  messages: Messages;
}

export function AboutCoverageOverview({
  overview,
  categories,
  locale,
  messages,
}: AboutCoverageOverviewProps) {
  return (
    <section
      aria-labelledby="about-coverage-heading"
      className="border-t border-border bg-about-page py-12 md:py-16"
    >
      <Container>
        <div className="max-w-3xl space-y-3">
          <span className="inline-flex items-center rounded-pill bg-about-badge px-3 py-1 font-heading text-[11px] font-bold tracking-[0.08em] text-about-badge-text uppercase">
            {overview.badge}
          </span>
          <SectionTitle
            headingId="about-coverage-heading"
            as="h2"
            variant="display"
            title={overview.title}
            headingClassName="text-about-heading text-[34px] sm:text-[42px]"
            underlineClassName="h-[4px] w-14"
          />
          <p className="font-sans text-base leading-relaxed text-about-bento-ink/85">
            {overview.subtitle}
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <div className="rounded-[24px] border border-about-believe-border bg-about-believe p-6 shadow-card lg:col-span-7">
            <h3 className="font-heading text-lg font-bold text-about-heading">
              {overview.categoriesHeading}
            </h3>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {categories.map((category) => {
                const label = resolveCategoryDisplayName(
                  category.slug,
                  locale,
                  categories,
                  messages.categories
                );
                return (
                  <Link
                    key={category.slug}
                    href={`/${category.slug}`}
                    className="inline-flex min-h-10 items-center rounded-pill border border-about-believe-border bg-surface px-4 py-1.5 font-heading text-sm font-semibold text-about-heading transition-colors hover:border-brand-red hover:text-brand-red"
                  >
                    {label}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-5 rounded-[24px] border border-about-mission-border bg-about-mission p-6 shadow-card lg:col-span-5">
            <div>
              <h3 className="font-heading text-lg font-bold text-about-heading">
                {overview.formatsHeading}
              </h3>
              <ul className="mt-3 space-y-3 text-sm text-about-bento-ink/85">
                <li>
                  <Link
                    href="/shows"
                    className="font-heading font-bold text-about-heading hover:text-brand-red hover:underline"
                  >
                    {overview.showsCardTitle} →
                  </Link>
                  <p className="mt-0.5 leading-relaxed">{overview.showsCardBody}</p>
                </li>
                <li>
                  <Link
                    href="/originals"
                    className="font-heading font-bold text-about-heading hover:text-brand-red hover:underline"
                  >
                    {overview.originalsCardTitle} →
                  </Link>
                  <p className="mt-0.5 leading-relaxed">{overview.originalsCardBody}</p>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-4 rounded-[24px] border border-border bg-surface p-6 shadow-card sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl space-y-1">
            <h3 className="font-heading text-lg font-bold text-about-heading">
              {overview.newsroomHeading}
            </h3>
            <p className="font-sans text-sm leading-relaxed text-about-bento-ink/85">
              {overview.newsroomBody}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/our-team" className={getPillClassName("blue", "md", "min-h-11 font-bold")}>
              {messages.footer.staff}
            </Link>
            <Link href="/contact" className={getPillClassName("red", "md", "min-h-11 font-bold")}>
              {messages.footer.contact}
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
