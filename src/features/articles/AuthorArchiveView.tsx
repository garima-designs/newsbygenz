"use client";

import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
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
  title: string;
  titleHi?: string;
  socials?: {
    x?: string;
    instagram?: string;
    linkedin?: string;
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
    <div className="bg-bg pb-16 text-text">
      <Container as="section" className="pt-8 md:pt-10">
        <Breadcrumbs items={[{ label: displayAuthor.name }]} />

        <div className="mt-5 flex flex-wrap items-center gap-6 rounded-card border border-border bg-surface p-6 shadow-card md:p-8 dark:bg-surface-glass dark:shadow-glass">
          <AuthorAvatar
            src={author.avatar}
            name={displayAuthor.name}
            size="xl"
            className="border-2 border-brand-blue"
          />

          <div className="min-w-0 flex-1 space-y-2">
            <h1 className="font-display text-[32px] leading-tight text-text sm:text-[42px]">
              {displayAuthor.name}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted">{displayAuthor.bio}</p>
            <p className="text-xs font-semibold text-muted">
              {displayedTotal}{" "}
              {locale === "hi"
                ? "प्रकाशित लेख"
                : displayedTotal === 1
                  ? "published story"
                  : "published stories"}
            </p>
            {(author.socials?.x || author.socials?.instagram || author.socials?.linkedin) && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {author.socials?.x && (
                  <a
                    href={author.socials.x}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-pill border border-border bg-bg px-3 py-1 text-xs font-semibold text-text transition-colors hover:border-brand-blue hover:text-brand-blue"
                  >
                    X / Twitter
                  </a>
                )}
                {author.socials?.instagram && (
                  <a
                    href={author.socials.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-pill border border-border bg-bg px-3 py-1 text-xs font-semibold text-text transition-colors hover:border-brand-blue hover:text-brand-blue"
                  >
                    Instagram
                  </a>
                )}
                {author.socials?.linkedin && (
                  <a
                    href={author.socials.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-pill border border-border bg-bg px-3 py-1 text-xs font-semibold text-text transition-colors hover:border-brand-blue hover:text-brand-blue"
                  >
                    LinkedIn
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <ArchiveListingBlock
          initialArticles={articles}
          total={displayedTotal}
          initialPage={page}
          initialSort={sort}
          showFeaturedFirst={page === 1}
          fetchQuery={{ author: author.slug }}
          badgeMode="tag"
          emptyState={emptyState}
        />
      </Container>
    </div>
  );
}
