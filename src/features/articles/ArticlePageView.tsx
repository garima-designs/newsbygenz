"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Eye, List, Sparkles, TrendingUp } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Carousel } from "@/components/ui/Carousel";
import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { SafeImage } from "@/components/ui/SafeImage";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { useLocale, useMessages } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { CATEGORIES, getCategoryBySlug } from "@/lib/categories.config";
import { slugify } from "@/lib/editorial";
import { formatPublishedDate, formatReadTime } from "@/lib/formatters";
import type { Article, CategoryConfig } from "@/types";
import type { TocHeading } from "./articleHtml.utils";
import { ArticleCard } from "./ArticleCard";
import { ArticleEngagementControls, ArticleReadingProgressBar } from "./ArticleInteractiveTools";

interface ArticlePageViewProps {
  article: Article;
  safeBodyHtml: string;
  toc: TocHeading[];
  safeBodyHtmlHi?: string;
  tocHi?: TocHeading[];
  relatedArticles: Article[];
  trendingArticles: Article[];
  moreInCategory: Article[];
  moreByAuthor: Article[];
  adjacent: { prev: Article | null; next: Article | null };
  activeCategories?: CategoryConfig[];
  isPreview?: boolean;
}

export function ArticlePageView({
  article,
  safeBodyHtml,
  toc,
  safeBodyHtmlHi,
  tocHi,
  relatedArticles,
  trendingArticles,
  moreInCategory,
  moreByAuthor,
  adjacent,
  activeCategories = [...CATEGORIES],
  isPreview = false,
}: ArticlePageViewProps) {
  const { locale } = useLocale();
  const messages = useMessages();
  const localizedArticle = localized(article, locale);
  const activeBodyHtml = locale === "hi" && safeBodyHtmlHi ? safeBodyHtmlHi : safeBodyHtml;
  const activeToc = locale === "hi" && safeBodyHtmlHi && tocHi ? tocHi : toc;
  const categoryLabel =
    messages.categories[article.category]?.label ??
    getCategoryBySlug(article.category)?.label ??
    article.category;

  const authorSlug = article.author.slug || slugify(article.author.name);
  const publishedMs = new Date(article.publishedAt).getTime();
  const updatedMs = article.updatedAt ? new Date(article.updatedAt).getTime() : publishedMs;
  const showUpdated = updatedMs - publishedMs > 60 * 60 * 1000;

  const distinctKeyPoints = (article.keyPoints ?? [])
    .map((pt) => pt.trim())
    .filter(
      (pt) =>
        pt.length > 0 &&
        pt.toLowerCase() !== localizedArticle.excerpt.trim().toLowerCase() &&
        pt.toLowerCase() !== article.excerpt.trim().toLowerCase()
    );

  const rawPullQuote =
    locale === "hi" ? article.pullQuoteHi || article.pullQuote : article.pullQuote;
  const distinctPullQuote =
    rawPullQuote &&
    rawPullQuote.trim().length > 0 &&
    rawPullQuote.trim().toLowerCase() !== localizedArticle.excerpt.trim().toLowerCase() &&
    rawPullQuote.trim().toLowerCase() !== article.excerpt.trim().toLowerCase()
      ? rawPullQuote.trim()
      : "";

  const allTagChips = Array.from(
    new Set([article.tag, ...(article.tags ?? [])].filter((t): t is string => Boolean(t?.trim())))
  );

  return (
    <div className="bg-bg pb-16 text-text">
      <ArticleReadingProgressBar />

      {isPreview && (
        <div className="border-b border-brand-yellow/50 bg-brand-yellow/15 px-4 py-2.5 text-center text-xs font-bold text-text">
          Editorial Preview Mode ({article.status.toUpperCase()}) — visible only to signed-in
          newsroom staff.{" "}
          <Link href="/admin/articles" className="underline hover:text-brand-blue">
            Back to CMS
          </Link>
        </div>
      )}

      <Container as="article" className="pt-8 md:pt-10">
        <Breadcrumbs
          items={[
            { label: categoryLabel, href: `/${article.category}` },
            { label: localizedArticle.title },
          ]}
        />

        {/* Editorial Headline Header */}
        <header className="mt-5 max-w-4xl space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href={`/${article.category}`} className={getPillClassName("red", "sm")}>
              {categoryLabel}
            </Link>
            {localizedArticle.tag && (
              <Link
                href={`/tag/${slugify(localizedArticle.tag)}`}
                className={getPillClassName("blue", "sm")}
              >
                {localizedArticle.tag}
              </Link>
            )}
          </div>

          <h1 className="font-display text-[34px] leading-[1.06] tracking-tight text-text sm:text-[44px] lg:text-[52px]">
            {localizedArticle.title}
          </h1>

          <p className="font-heading text-lg leading-relaxed font-semibold text-muted sm:text-xl">
            {localizedArticle.excerpt}
          </p>

          {/* Author & Metadata Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-y border-border py-3.5 text-sm">
            <Link href={`/author/${authorSlug}`} className="group flex items-center gap-3">
              <div className="relative h-11 w-11 overflow-hidden rounded-full border border-border bg-surface">
                <SafeImage
                  src={article.author.avatar}
                  alt={localizedArticle.authorName}
                  fill
                  sizes="44px"
                  className="object-cover"
                />
              </div>
              <div>
                <p className="font-heading text-sm font-bold text-text transition-colors group-hover:text-brand-blue">
                  {localizedArticle.authorName}
                </p>
                <p className="text-xs text-muted">
                  {article.author.title ||
                    (locale === "hi" ? "संपादकीय संवाददाता" : "Editorial Correspondent")}
                </p>
              </div>
            </Link>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted">
              <span>{formatPublishedDate(article.publishedAt, locale)}</span>
              {showUpdated && article.updatedAt && (
                <span>
                  {locale === "hi" ? "अपडेट:" : "Updated"}{" "}
                  {formatPublishedDate(article.updatedAt, locale)}
                </span>
              )}
              <span>• {formatReadTime(article.readTimeMinutes, locale)}</span>
              {typeof article.views === "number" && article.views > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5" />
                  {article.views.toLocaleString()} {locale === "hi" ? "पाठक" : "reads"}
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Full-bleed Framed 16:9 Hero Media */}
        <figure className="mt-6">
          <div className="skeleton-shimmer relative aspect-video w-full overflow-hidden rounded-card border border-border bg-bg-elevated shadow-card">
            <SafeImage
              src={article.heroImage.src}
              alt={article.heroImage.alt}
              fill
              priority
              placeholder="blur"
              blurDataURL={article.heroImage.blurDataURL}
              sizes="(max-width: 768px) 100vw, (max-width: 1280px) 94vw, 1360px"
              className="object-cover"
              style={{
                objectPosition: `${article.heroImage.focalPoint.x}% ${article.heroImage.focalPoint.y}%`,
              }}
            />
          </div>
          {(article.heroImage.caption || article.heroImage.credit) && (
            <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span>{article.heroImage.caption}</span>
              {article.heroImage.credit && (
                <span className="font-semibold">Credit: {article.heroImage.credit}</span>
              )}
            </figcaption>
          )}
        </figure>

        {/* 12-Column Editorial Grid */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Col 1: Desktop Sticky Share / Like Rail */}
          <div className="xl:col-span-1">
            <ArticleEngagementControls
              slug={article.slug}
              title={localizedArticle.title}
              initialLikes={article.likes ?? 0}
              initialShares={article.shares ?? 0}
              trackView={!isPreview}
            />
          </div>

          {/* Main Reading Column */}
          <div className="min-w-0 space-y-8 lg:col-span-8 xl:col-span-7">
            {/* Key Takeaways Box (separate optional editorial field) */}
            {distinctKeyPoints.length > 0 && (
              <section
                aria-label="Key Takeaways"
                className="rounded-2xl border border-brand-blue/25 bg-brand-blue/5 p-5 sm:p-6"
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-brand-red" />
                  <h2 className="font-heading text-base font-bold tracking-wide text-text uppercase">
                    {locale === "hi" ? "मुख्य बिंदु" : "Key Takeaways"}
                  </h2>
                </div>
                <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-text">
                  {distinctKeyPoints.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-red"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Dedicated Editorial Pull-Quote (only renders when explicitly authored) */}
            {distinctPullQuote && (
              <blockquote className="rounded-r-2xl border-l-4 border-brand-red bg-surface px-6 py-5 shadow-card">
                <span
                  aria-hidden="true"
                  className="mb-1 block font-display text-3xl leading-none text-brand-red"
                >
                  &ldquo;
                </span>
                <p className="font-heading text-lg leading-snug font-bold text-text italic sm:text-xl">
                  {distinctPullQuote}
                </p>
              </blockquote>
            )}

            {/* Mobile/Tablet Collapsible TOC */}
            {activeToc.length >= 2 && (
              <details className="rounded-2xl border border-border bg-surface p-4 lg:hidden">
                <summary className="flex cursor-pointer items-center gap-2 font-heading text-sm font-bold text-text">
                  <List className="h-4 w-4 text-brand-blue" />
                  {locale === "hi" ? "इस रिपोर्ट में" : "In this story"}
                </summary>
                <ul className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
                  {activeToc.map((heading) => (
                    <li key={heading.id} className={heading.level === 3 ? "pl-3" : ""}>
                      <a
                        href={`#${heading.id}`}
                        className="text-muted transition-colors hover:text-brand-blue"
                      >
                        {heading.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {/* Sanitized Rich Editorial Body */}
            <div
              className="article-prose max-w-[700px] space-y-5 font-sans text-[17.5px] leading-[1.78] text-text sm:text-[18.5px] [&_a]:font-semibold [&_a]:text-brand-blue [&_a]:underline [&_blockquote]:my-6 [&_blockquote]:rounded-r-xl [&_blockquote]:border-l-4 [&_blockquote]:border-brand-red [&_blockquote]:bg-surface [&_blockquote]:px-5 [&_blockquote]:py-4 [&_blockquote]:font-heading [&_blockquote]:text-lg [&_blockquote]:text-text [&_blockquote]:italic [&_h2]:mt-8 [&_h2]:scroll-mt-44 [&_h2]:font-heading [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-text [&_h3]:mt-6 [&_h3]:scroll-mt-44 [&_h3]:font-heading [&_h3]:text-xl [&_h3]:font-bold [&_h3]:text-text [&_iframe]:my-6 [&_iframe]:aspect-video [&_iframe]:w-full [&_iframe]:rounded-xl [&_img]:my-6 [&_img]:h-auto [&_img]:w-full [&_img]:rounded-xl [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6 md:[&>p:first-of-type::first-letter]:float-left md:[&>p:first-of-type::first-letter]:mt-[0.04em] md:[&>p:first-of-type::first-letter]:mr-[0.06em] md:[&>p:first-of-type::first-letter]:font-heading md:[&>p:first-of-type::first-letter]:text-[3.1rem] md:[&>p:first-of-type::first-letter]:leading-[0.82] md:[&>p:first-of-type::first-letter]:font-extrabold md:[&>p:first-of-type::first-letter]:text-brand-red"
              dangerouslySetInnerHTML={{ __html: activeBodyHtml }}
            />

            {/* Topic Tags Strip */}
            {allTagChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-6">
                <span className="text-xs font-bold tracking-wide text-muted uppercase">
                  {locale === "hi" ? "विषय टैग:" : "Topics:"}
                </span>
                {allTagChips.map((tagName) => (
                  <Link
                    key={tagName}
                    href={`/tag/${slugify(tagName)}`}
                    className="rounded-pill border border-border bg-surface px-3.5 py-1 text-xs font-semibold text-text transition-colors hover:border-brand-blue hover:text-brand-blue"
                  >
                    #{tagName}
                  </Link>
                ))}
              </div>
            )}

            {/* Author Bio Card */}
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-card">
              <div className="flex flex-wrap items-start gap-4">
                <Link
                  href={`/author/${authorSlug}`}
                  className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border border-border bg-bg"
                >
                  <SafeImage
                    src={article.author.avatar}
                    alt={localizedArticle.authorName}
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                </Link>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      href={`/author/${authorSlug}`}
                      className="font-heading text-lg font-bold text-text hover:text-brand-blue"
                    >
                      {localizedArticle.authorName}
                    </Link>
                    <Link
                      href={`/author/${authorSlug}`}
                      className="text-xs font-bold text-brand-blue hover:underline"
                    >
                      {locale === "hi" ? "इस लेखक के अन्य लेख →" : "More from this author →"}
                    </Link>
                  </div>
                  <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                    {article.author.title ||
                      (locale === "hi" ? "खबर बाय GenZ न्यूज़़रूम" : "Khabar By GenZ Staff")}
                  </p>
                  <p className="text-sm leading-relaxed text-muted">
                    {article.author.bio ||
                      (locale === "hi"
                        ? "युवा दृष्टिकोण से भारतीय राजनीति, संस्कृति और जमीनी हकीकत की रिपोर्टिंग।"
                        : "Reporting at the intersection of Indian civic life, youth culture, and accountability journalism.")}
                  </p>
                </div>
              </div>

              {moreByAuthor.length > 0 && (
                <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                  {moreByAuthor.slice(0, 2).map((item) => (
                    <Link
                      key={item.id}
                      href={`/article/${item.slug}`}
                      className="rounded-xl border border-border bg-bg p-3 text-xs font-semibold text-text transition-colors hover:border-brand-blue hover:text-brand-blue"
                    >
                      <span className="line-clamp-2">{localized(item, locale).title}</span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Previous / Next Article in Same Category */}
            {(adjacent.prev || adjacent.next) && (
              <nav
                aria-label="Adjacent category stories"
                className="grid gap-4 border-t border-border pt-6 sm:grid-cols-2"
              >
                {adjacent.prev ? (
                  <Link
                    href={`/article/${adjacent.prev.slug}`}
                    className="group rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-brand-blue"
                  >
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-muted uppercase group-hover:text-brand-blue">
                      <ArrowLeft className="h-3.5 w-3.5" />
                      {locale === "hi" ? "पिछली खबर" : "Previous Story"}
                    </span>
                    <p className="mt-1.5 line-clamp-2 font-heading text-sm font-bold text-text">
                      {localized(adjacent.prev, locale).title}
                    </p>
                  </Link>
                ) : (
                  <div className="hidden sm:block" />
                )}

                {adjacent.next && (
                  <Link
                    href={`/article/${adjacent.next.slug}`}
                    className="group rounded-2xl border border-border bg-surface p-4 text-right transition-colors hover:border-brand-blue"
                  >
                    <span className="inline-flex items-center justify-end gap-1 text-xs font-bold text-muted uppercase group-hover:text-brand-blue">
                      {locale === "hi" ? "अगली खबर" : "Next Story"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                    <p className="mt-1.5 line-clamp-2 font-heading text-sm font-bold text-text">
                      {localized(adjacent.next, locale).title}
                    </p>
                  </Link>
                )}
              </nav>
            )}

            {/* Compact Branded Reader / Tips CTA (WCAG AA contrast via solid deep brand-navy surface) */}
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-border bg-brand-navy p-6 text-on-brand shadow-card sm:p-7">
              <div className="space-y-2">
                <Logo variant="mic" size={34} />
                <h2 className="font-heading text-xl font-bold text-on-brand">
                  {locale === "hi"
                    ? "कोई ग्राउंड स्टोरी या न्यूज़ टिप साझा करनी है?"
                    : "Got a ground report or newsroom tip?"}
                </h2>
                <p className="max-w-lg text-sm leading-relaxed text-on-brand/85">
                  {locale === "hi"
                    ? "हमारे संपादकों को सीधे पिच भेजें या अपने शहर के मुद्दे बताएं।"
                    : "Send verified tips, campus reports, or story pitches directly to our editorial desk."}
                </p>
              </div>
              <Link href="/tips" className={getPillClassName("red", "md", "shrink-0 font-bold")}>
                {locale === "hi" ? "टिप भेजें" : "Send a Tip"}
              </Link>
            </section>
          </div>

          {/* Sticky Right Sidebar (self-start ensures it stays inside grid height and never overlaps footer) */}
          <aside className="space-y-6 lg:col-span-4 lg:self-start">
            <div className="space-y-6 lg:sticky lg:top-40">
              {activeToc.length >= 2 && (
                <div className="hidden rounded-2xl border border-border bg-surface p-5 shadow-card lg:block">
                  <div className="flex items-center gap-2 border-b border-border pb-3">
                    <List className="h-4 w-4 text-brand-blue" />
                    <h2 className="font-heading text-sm font-bold tracking-wide text-text uppercase">
                      {locale === "hi" ? "इस रिपोर्ट में" : "In This Story"}
                    </h2>
                  </div>
                  <ul className="mt-3 space-y-2 text-xs">
                    {activeToc.map((heading) => (
                      <li key={heading.id} className={heading.level === 3 ? "pl-3" : ""}>
                        <a
                          href={`#${heading.id}`}
                          className="block leading-snug text-muted transition-colors hover:text-brand-blue"
                        >
                          {heading.text}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Trending Top 5 */}
              {trendingArticles.length > 0 && (
                <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
                  <div className="flex items-center gap-2 border-b border-border pb-3">
                    <TrendingUp className="h-4 w-4 text-brand-red" />
                    <h2 className="font-heading text-sm font-bold tracking-wide text-text uppercase">
                      {locale === "hi" ? "ट्रेंडिंग खबरें" : "Trending Now"}
                    </h2>
                  </div>
                  <ol className="mt-3 divide-y divide-border">
                    {trendingArticles.map((item, idx) => (
                      <li key={item.id} className="py-3 first:pt-1 last:pb-0">
                        <Link
                          href={`/article/${item.slug}`}
                          className="group flex items-start gap-3"
                        >
                          <span className="font-display text-2xl leading-none text-brand-red/70 group-hover:text-brand-red">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <div className="min-w-0">
                            <p className="line-clamp-2 font-heading text-sm font-bold text-text transition-colors group-hover:text-brand-blue">
                              {localized(item, locale).title}
                            </p>
                            <p className="mt-1 text-[11px] text-muted">
                              {messages.categories[item.category]?.label ?? item.category}
                            </p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Categories Quick List */}
              <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
                <h2 className="border-b border-border pb-3 font-heading text-sm font-bold tracking-wide text-text uppercase">
                  {locale === "hi" ? "सभी अनुभाग" : "Coverage Beats"}
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {activeCategories.map((cat) => (
                    <Link
                      key={cat.slug}
                      href={`/${cat.slug}`}
                      className="rounded-pill border border-border bg-bg px-3 py-1 text-xs font-semibold text-text transition-colors hover:border-brand-blue hover:text-brand-blue"
                    >
                      {messages.categories[cat.slug]?.label ?? cat.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* Related Articles Grid */}
        {relatedArticles.length > 0 && (
          <section className="mt-16 border-t border-border pt-12">
            <SectionHeader
              title={locale === "hi" ? "संबंधित खबरें" : "Related Stories"}
              subtitle={
                locale === "hi"
                  ? "इसी विषय और अनुभाग से जुड़ी प्रमुख रिपोर्ट्स"
                  : "Curated follow-up reads from the same beat and topics"
              }
              headingId="related-stories-heading"
              className="mb-8"
            />
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {relatedArticles.slice(0, 6).map((rel) => (
                <ArticleCard
                  key={rel.id}
                  article={rel}
                  badgeLabel={
                    localized(rel, locale).tag ||
                    messages.categories[rel.category]?.label ||
                    rel.category
                  }
                  pillVariant="white-blue"
                  className="w-full sm:w-full lg:w-full xl:w-full"
                />
              ))}
            </div>
          </section>
        )}

        {/* More in Category Carousel */}
        {moreInCategory.length > 0 && (
          <section className="mt-16 border-t border-border pt-12">
            <SectionHeader
              title={locale === "hi" ? `${categoryLabel} से और खबरें` : `More in ${categoryLabel}`}
              subtitle={
                locale === "hi"
                  ? "ताज़ा रिपोर्ट्स और विश्लेषण देखें"
                  : "Browse the latest dispatches from this beat"
              }
              actionHref={`/${article.category}`}
              headingId="more-in-category-heading"
              className="mb-8"
            />
            <div>
              <Carousel ariaLabel={`More in ${categoryLabel}`} itemCount={moreInCategory.length}>
                {moreInCategory.map((item) => (
                  <ArticleCard
                    key={item.id}
                    article={item}
                    badgeLabel={localized(item, locale).tag || categoryLabel}
                    pillVariant="red-white"
                  />
                ))}
              </Carousel>
            </div>
          </section>
        )}
      </Container>
    </div>
  );
}
