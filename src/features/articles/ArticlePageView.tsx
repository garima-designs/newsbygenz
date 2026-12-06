"use client";

import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { SafeImage } from "@/components/ui/SafeImage";
import { useLocale, useMessages } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { getCategoryBySlug } from "@/lib/categories.config";
import { formatPublishedDate, formatReadTime } from "@/lib/formatters";
import type { Article } from "@/types";

interface ArticlePageViewProps {
  article: Article;
}

export function ArticlePageView({ article }: ArticlePageViewProps) {
  const { locale } = useLocale();
  const messages = useMessages();
  const localizedArticle = localized(article, locale);
  const categoryLabel =
    messages.categories[article.category]?.label ??
    getCategoryBySlug(article.category)?.label ??
    article.category;

  return (
    <Container as="article" className="py-10">
      <div className="mx-auto max-w-3xl">
        <Breadcrumbs
          items={[
            { label: categoryLabel, href: `/${article.category}` },
            { label: localizedArticle.title },
          ]}
        />
      </div>
      <div className="mx-auto max-w-3xl space-y-5 rounded-card border border-border bg-surface p-6 shadow-card md:p-10">
        <div className="flex flex-wrap items-center gap-3">
          <Link href={`/${article.category}`} className={getPillClassName("blue", "sm")}>
            {categoryLabel}
          </Link>
          <span className="text-meta text-muted">
            {formatReadTime(article.readTimeMinutes, locale)}
          </span>
          <span className="text-meta text-muted">
            {formatPublishedDate(article.publishedAt, locale)}
          </span>
        </div>

        <h1 className="text-section-title text-text">{localizedArticle.title}</h1>
        <p className="text-body text-muted">{localizedArticle.excerpt}</p>

        <div className="relative aspect-video w-full overflow-hidden rounded-card-sm bg-bg-elevated">
          <SafeImage
            src={article.heroImage.src}
            alt={article.heroImage.alt}
            fill
            priority
            placeholder={article.heroImage.blurDataURL ? "blur" : undefined}
            blurDataURL={article.heroImage.blurDataURL}
            sizes="(max-width: 768px) 100vw, 768px"
            className="object-cover"
            style={{
              objectPosition: `${article.heroImage.focalPoint.x}% ${article.heroImage.focalPoint.y}%`,
            }}
          />
        </div>

        <div className="space-y-4 border-t border-border pt-5">
          {article.body.map((paragraph, index) => (
            <p key={index} className="text-body text-text">
              {paragraph}
            </p>
          ))}
        </div>
      </div>
    </Container>
  );
}
