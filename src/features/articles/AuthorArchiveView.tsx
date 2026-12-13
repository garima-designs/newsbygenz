"use client";

import Link from "next/link";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { useLocale, useMessages } from "@/i18n/context";
import { filterArticlesForLocale, localized, localizedAuthor } from "@/i18n/localized";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import type { Article } from "@/types";
import { ArticleCard } from "./ArticleCard";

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
  totalPages,
}: {
  author: AuthorArchiveProfile;
  articles: Article[];
  total: number;
  page: number;
  totalPages: number;
}) {
  const { locale } = useLocale();
  const messages = useMessages();
  const { activeCategories } = useSiteSettings();
  const articles = filterArticlesForLocale(rawArticles, locale);
  const displayAuthor = localizedAuthor(author, locale);
  const displayedTotal = articles.length === rawArticles.length ? total : articles.length;

  return (
    <div className="bg-bg pb-16 text-text">
      <Container as="section" className="pt-8 md:pt-10">
        <Breadcrumbs items={[{ label: displayAuthor.name }]} />

        <div className="mt-5 flex flex-wrap items-center gap-6 rounded-card border border-border bg-surface p-6 shadow-card md:p-9">
          <AuthorAvatar
            src={author.avatar}
            name={displayAuthor.name}
            size="xl"
            className="border-2 border-brand-blue"
          />

          <div className="min-w-0 flex-1 space-y-2">
            <span className="inline-flex rounded-pill bg-brand-blue/10 px-3 py-1 text-xs font-bold text-brand-blue uppercase">
              {displayAuthor.title}
            </span>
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

        {articles.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted">
            {locale === "hi"
              ? "इस लेखक का अभी कोई प्रकाशित लेख नहीं है।"
              : "No published stories from this author yet."}
          </div>
        ) : (
          <div className="mt-8 grid auto-rows-fr grid-cols-1 items-stretch gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-4">
            {articles.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                badgeLabel={
                  localized(article, locale).tag ||
                  resolveCategoryDisplayName(
                    article.category,
                    locale,
                    activeCategories,
                    messages.categories
                  )
                }
                pillVariant="white-blue"
                className="w-full sm:w-full lg:w-full xl:w-full"
              />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-10 flex items-center justify-between border-t border-border pt-6 text-xs font-semibold">
            <span className="text-muted">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              {page > 1 && (
                <Link
                  href={`/author/${author.slug}?page=${page - 1}`}
                  className="rounded-pill border border-border bg-surface px-4 py-2 text-text"
                >
                  Previous
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/author/${author.slug}?page=${page + 1}`}
                  className="rounded-pill bg-brand-blue px-4 py-2 text-on-brand"
                >
                  Next
                </Link>
              )}
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}
