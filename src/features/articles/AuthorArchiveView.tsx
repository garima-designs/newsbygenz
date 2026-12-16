"use client";

import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { ProfileSocialLinks } from "@/components/ui/ProfileSocialLinks";
import { useLocale } from "@/i18n/context";
import { filterArticlesForLocale, localizedAuthor } from "@/i18n/localized";
import type { Article } from "@/types";
import { ArchiveListingBlock, type ArchiveSortOption } from "./ArchiveListingBlock";

interface AuthorArchiveProfile {
  id: string;
  name: string;
  nameHi?: string;
  slug: string;
  avatar: string;
  bio: string;
  bioHi?: string;
  publicEmail?: string;
  title: string;
  titleHi?: string;
  socials?: {
    x?: string;
    instagram?: string;
    linkedin?: string;
    facebook?: string;
  };
}

export function AuthorArchiveView({
  author,
  articles: rawArticles,
  total,
  page,
  sort = "latest",
}: {
  author: AuthorArchiveProfile;
  articles: Article[];
  total: number;
  page: number;
  totalPages?: number;
  sort?: ArchiveSortOption;
}) {
  const { locale } = useLocale();
  const articles = filterArticlesForLocale(rawArticles, locale);
  const displayAuthor = localizedAuthor(author, locale);
  const displayedTotal = articles.length === rawArticles.length ? total : articles.length;

  const emptyState = (
    <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted">
      {locale === "hi"
        ? "इस लेखक का अभी कोई प्रकाशित लेख नहीं है।"
        : "No published stories from this author yet."}
    </div>
  );

  return (
    <div className="bg-bg pt-6 pb-16 text-text md:pt-8">
      <Container as="section">
        <Breadcrumbs items={[{ label: displayAuthor.name }]} />

        {/* Minimal Author Identity (Strictly Name + "Khabar By GenZ" only) */}
        <header className="mt-5 flex flex-wrap items-center gap-5 border-b border-[var(--divider)] pb-7">
          <AuthorAvatar
            src={author.avatar}
            name={displayAuthor.name}
            size="xl"
            className="border-2 border-border-strong"
          />

          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[32px] leading-tight text-[var(--heading)] sm:text-[42px]">
              {displayAuthor.name}
            </h1>
            <p className="mt-1 font-heading text-sm font-bold text-brand-red">Khabar By GenZ</p>
          </div>
        </header>

        {/* Separate Readable About & Verified Social Section */}
        {((locale === "hi" ? author.bioHi?.trim() || author.bio?.trim() : author.bio?.trim()) ||
          author.publicEmail?.trim() ||
          author.socials?.instagram ||
          author.socials?.x ||
          author.socials?.linkedin ||
          author.socials?.facebook) && (
          <section
            aria-label={locale === "hi" ? "लेखक परिचय" : "About author"}
            className="mt-6 rounded-[var(--radius-card)] border border-border bg-surface p-5 shadow-card sm:p-6 dark:bg-surface-glass"
          >
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div className="max-w-3xl space-y-2">
                <h2 className="font-heading text-sm font-bold tracking-[0.06em] text-[var(--heading)] uppercase">
                  {locale === "hi" ? "परिचय" : "About"}
                </h2>
                {displayAuthor.bio ? (
                  <p className="font-sans text-[15px] leading-[1.7] text-[var(--text-body)]">
                    {displayAuthor.bio}
                  </p>
                ) : (
                  author.bio?.trim() && (
                    <p className="font-sans text-[15px] leading-[1.7] text-[var(--text-body)]">
                      {author.bio.trim()}
                    </p>
                  )
                )}
              </div>

              <ProfileSocialLinks
                name={displayAuthor.name}
                socials={author.socials}
                publicEmail={author.publicEmail}
                className="shrink-0"
              />
            </div>
          </section>
        )}

        {/* Published Stories Collection Heading + Real Count */}
        <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-section-title text-[var(--heading)]">
              {locale === "hi" ? "प्रकाशित खबरें" : "Published Stories"}
            </h2>
            <span aria-hidden="true" className="mt-1.5 block h-1 w-14 rounded-full bg-brand-red" />
          </div>
          <span className="inline-flex items-center rounded-pill border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            {displayedTotal}{" "}
            {locale === "hi"
              ? "प्रकाशित लेख"
              : displayedTotal === 1
                ? "published story"
                : "published stories"}
          </span>
        </div>

        <ArchiveListingBlock
          initialArticles={articles}
          total={displayedTotal}
          initialPage={page}
          initialSort={sort}
          showFeaturedFirst={false}
          fetchQuery={{ author: author.slug }}
          badgeMode="category"
          emptyState={emptyState}
        />
      </Container>
    </div>
  );
}
