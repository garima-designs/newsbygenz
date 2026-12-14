import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageIntroHeader } from "@/components/layout/PageIntroHeader";
import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { localizedAuthor } from "@/i18n/localized";
import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { slugify } from "@/lib/editorial";
import { getCachedLatestArticles } from "@/services/cachedContent";

const enCopy = getMessages("en").staticPages.staff;

export const metadata: Metadata = {
  title: enCopy.metaTitle,
  description: enCopy.metaDescription,
};

async function StaffDirectoryBody() {
  const [locale, articles] = await Promise.all([getRequestLocale(), getCachedLatestArticles(100)]);
  const messages = getMessages(locale);
  const copy = messages.staticPages.staff;

  const uniqueWriters = new Map<string, { slug: string; name: string; avatar?: string }>();
  for (const article of articles) {
    const displayAuthor = localizedAuthor(article.author, locale);
    const authorSlug = article.author.slug || slugify(article.author.name);
    if (!authorSlug || !displayAuthor.name.trim()) continue;
    if (!uniqueWriters.has(authorSlug)) {
      uniqueWriters.set(authorSlug, {
        slug: authorSlug,
        name: displayAuthor.name,
        avatar: article.author.avatar,
      });
    }
  }
  const writers = Array.from(uniqueWriters.values());

  return (
    <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
      <Container>
        <PageIntroHeader
          breadcrumbs={[{ label: copy.breadcrumb }]}
          title={copy.title}
          description={copy.lead}
          isHindi={locale === "hi"}
        />

        <p className="mt-6 max-w-3xl font-sans text-base leading-relaxed text-[var(--text-body)]">
          {copy.body}
        </p>

        {writers.length > 0 && (
          <section className="mt-10">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-section-title text-[var(--heading)]">
                  {locale === "hi" ? "लेखक और योगदानकर्ता" : "Editorial Writers"}
                </h2>
                <span
                  aria-hidden="true"
                  className="mt-1.5 block h-1 w-14 rounded-full bg-brand-red"
                />
              </div>
              <span className="inline-flex items-center rounded-pill border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                {writers.length}{" "}
                {locale === "hi" ? "योगदानकर्ता" : writers.length === 1 ? "writer" : "writers"}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {writers.map((writer) => (
                <Link
                  key={writer.slug}
                  href={`/author/${writer.slug}`}
                  className="card-interactive group flex items-center gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-5 shadow-card transition-[background-color,border-color,box-shadow] duration-200 hover:border-border-strong hover:bg-[var(--surface-card-hover)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:bg-surface-glass"
                >
                  <AuthorAvatar src={writer.avatar} name={writer.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-heading text-base font-bold text-[var(--heading)] transition-colors group-hover:text-brand-red">
                      {writer.name}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-muted">Khabar By GenZ</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-[var(--divider)] pt-6">
          <Link href="/contact" className={getPillClassName("red", "md", "min-h-11 font-bold")}>
            {locale === "hi" ? "संपादकीय डेस्क से संपर्क करें" : "Contact Newsroom"}
          </Link>
          <Link href="/" className={getPillClassName("blue", "md", "min-h-11 font-bold")}>
            {messages.nav.backToHome}
          </Link>
        </div>
      </Container>
    </div>
  );
}

export default function StaffPage() {
  return (
    <Suspense
      fallback={
        <Container className="pt-6 pb-16 md:pt-8">
          <h1 className="font-display text-[36px] leading-[1.05] text-[var(--heading)] sm:text-[46px] lg:text-[52px]">
            {enCopy.title}
          </h1>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((slot) => (
              <div key={slot} className="skeleton-shimmer h-24 rounded-[var(--radius-card)]" />
            ))}
          </div>
        </Container>
      }
    >
      <StaffDirectoryBody />
    </Suspense>
  );
}
