"use client";

import { useEffect, useState, type SyntheticEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Eye, Languages, List, Sparkles, TrendingUp } from "lucide-react";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Logo } from "@/components/brand/Logo";
import { AdaptiveEditorialImage } from "@/components/ui/AdaptiveEditorialImage";
import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Carousel } from "@/components/ui/Carousel";
import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { SafeImage } from "@/components/ui/SafeImage";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { useLocale, useMessages } from "@/i18n/context";
import { filterArticlesForLocale, hasMeaningfulHtmlOrText, localized } from "@/i18n/localized";
import { CATEGORIES, resolveCategoryDisplayName } from "@/lib/categories.config";
import { computeReadTimeMinutes, slugify } from "@/lib/editorial";
import { resolveArticleImagePresentation } from "@/lib/editorialMedia";
import { formatPublishedDate, formatReadTime } from "@/lib/formatters";
import { resolveTagDisplayName } from "@/lib/hindiGlossary";
import { cn } from "@/lib/utils";
import type { Article, CategoryConfig } from "@/types";
import type { TocHeading } from "./articleHtml.utils";
import { ArticleCard } from "./ArticleCard";
import { ArticleRichBody } from "./ArticleRichBody";
import { ArticleEngagementControls, ArticleReadingProgressBar } from "./ArticleInteractiveTools";

interface ArticlePageViewProps {
  article: Article;
  safeBodyHtml: string;
  toc: TocHeading[];
  safeBodyHtmlHi?: string;
  tocHi?: TocHeading[];
  initialArticleLang?: "en" | "hi";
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
  initialArticleLang,
  relatedArticles,
  trendingArticles,
  moreInCategory,
  moreByAuthor,
  adjacent,
  activeCategories = [...CATEGORIES],
  isPreview = false,
}: ArticlePageViewProps) {
  const { locale, registerArticleAvailability } = useLocale();
  const { setActiveArticleCategory } = useSiteSettings();
  const messages = useMessages();
  const filteredTrending = filterArticlesForLocale(trendingArticles, locale);
  const filteredRelated = filterArticlesForLocale(relatedArticles, locale);
  const filteredMoreInCategory = filterArticlesForLocale(moreInCategory, locale);
  const filteredMoreByAuthor = filterArticlesForLocale(moreByAuthor, locale);
  const filteredAdjacentPrev =
    adjacent.prev && filterArticlesForLocale([adjacent.prev], locale).length > 0
      ? adjacent.prev
      : null;
  const filteredAdjacentNext =
    adjacent.next && filterArticlesForLocale([adjacent.next], locale).length > 0
      ? adjacent.next
      : null;
  const hiT = article.translations?.hi;
  const hiTitle = (hiT?.title || article.titleHi || "").trim();
  const hiStandfirst = (hiT?.standfirst || article.excerptHi || "").trim();
  const hiBody = (safeBodyHtmlHi ?? hiT?.body ?? article.bodyHi ?? "").trim();

  const hasEnglish = Boolean(article.title?.trim() && hasMeaningfulHtmlOrText(safeBodyHtml));
  const hasHindi = Boolean(hiTitle && hasMeaningfulHtmlOrText(hiBody));
  const isStacked = article.displayMode === "stacked" && hasEnglish && hasHindi;

  const [selectedLang, setSelectedLang] = useState<"en" | "hi" | null>(initialArticleLang ?? null);
  const [coverRatio, setCoverRatio] = useState<number | null>(null);
  const relatedIds = new Set(filteredRelated.map((item) => item.id));
  const distinctMoreInCategory = filteredMoreInCategory.filter((item) => !relatedIds.has(item.id));
  void moreByAuthor;
  void filteredMoreByAuthor;

  function handleCoverLoad(event: SyntheticEvent<HTMLImageElement>) {
    const img = event.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    setCoverRatio(img.naturalWidth / img.naturalHeight);
  }

  const coverPresentation = resolveArticleImagePresentation(article, coverRatio);
  const useContainedCover =
    coverPresentation.cropMode === "contain" ||
    coverPresentation.cropMode === "center-poster" ||
    (typeof coverRatio === "number" && coverRatio > 0 && coverRatio < 1.15);

  useEffect(() => {
    if (isPreview) return;
    registerArticleAvailability({ hasEn: hasEnglish, hasHi: hasHindi });
    setActiveArticleCategory(article.category);
    return () => {
      registerArticleAvailability(null);
      setActiveArticleCategory(null);
    };
  }, [
    article.category,
    hasEnglish,
    hasHindi,
    isPreview,
    registerArticleAvailability,
    setActiveArticleCategory,
  ]);

  // Sync article language smoothly unless reader explicitly toggled on-page or target version is absent
  const requestedLang: "en" | "hi" = selectedLang ?? locale;
  const effectiveLang: "en" | "hi" = isStacked
    ? "en"
    : requestedLang === "hi"
      ? hasHindi
        ? "hi"
        : "en"
      : hasEnglish
        ? "en"
        : "hi";

  const showDirectLanguageFallbackNote =
    (locale === "hi" && !hasHindi && hasEnglish) || (locale === "en" && !hasEnglish && hasHindi);
  const directFallbackNoteText =
    locale === "hi" ? messages.article.onlyEnglishDirectNote : messages.article.onlyHindiDirectNote;

  function handleArticleLangChange(nextLang: "en" | "hi") {
    const savedY = typeof window !== "undefined" ? window.scrollY : 0;
    setSelectedLang(nextLang);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("lang", nextLang);
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      requestAnimationFrame(() => window.scrollTo({ top: savedY, behavior: "auto" }));
    }
  }

  const localizedArticle = localized(article, effectiveLang);
  const activeEditionMeta =
    effectiveLang === "hi" ? article.translations?.hi : article.translations?.en;
  const isAutoTranslatedEdition = activeEditionMeta?.source === "auto";
  const originalSourceLang: "en" | "hi" =
    activeEditionMeta?.sourceLang ?? (effectiveLang === "hi" ? "en" : "hi");
  const canSwitchToOriginal = originalSourceLang === "en" ? hasEnglish : hasHindi;
  const activeBodyHtml = effectiveLang === "hi" && hasHindi ? hiBody : safeBodyHtml || hiBody;
  const activeToc = effectiveLang === "hi" && hasHindi && tocHi ? tocHi : toc;
  const activeReadTime =
    effectiveLang === "hi" && hasHindi
      ? hiT?.readTimeMinutes || computeReadTimeMinutes(hiBody, "hi")
      : article.readTimeMinutes;

  const activeCoverAlt =
    effectiveLang === "hi" && hiT?.coverAlt?.trim() ? hiT.coverAlt : article.heroImage.alt;
  const activeCoverCaption =
    effectiveLang === "hi" && hiT?.coverCaption?.trim()
      ? hiT.coverCaption
      : article.heroImage.caption;

  const categoryLabel = resolveCategoryDisplayName(
    article.category,
    locale,
    activeCategories,
    messages.categories
  );

  const authorSlug = article.author.slug || slugify(article.author.name);
  const publishedMs = new Date(article.publishedAt).getTime();
  const updatedMs = article.updatedAt ? new Date(article.updatedAt).getTime() : publishedMs;
  const showUpdated = updatedMs - publishedMs > 60 * 60 * 1000;

  const rawKeyPoints =
    effectiveLang === "hi" && hiT?.keyPoints?.length ? hiT.keyPoints : (article.keyPoints ?? []);
  const distinctKeyPoints = rawKeyPoints
    .map((pt) => pt.trim())
    .filter(
      (pt) =>
        pt.length > 0 &&
        pt.toLowerCase() !== localizedArticle.excerpt.trim().toLowerCase() &&
        pt.toLowerCase() !== article.excerpt.trim().toLowerCase()
    );

  const hiDistinctKeyPoints = (hiT?.keyPoints ?? [])
    .map((pt) => pt.trim())
    .filter(
      (pt) => pt.length > 0 && pt.toLowerCase() !== (hiStandfirst || "").trim().toLowerCase()
    );

  const rawPullQuote =
    effectiveLang === "hi"
      ? hiT?.pullQuote || article.pullQuoteHi || article.pullQuote
      : article.pullQuote;
  const distinctPullQuote =
    rawPullQuote &&
    rawPullQuote.trim().length > 0 &&
    rawPullQuote.trim().toLowerCase() !== localizedArticle.excerpt.trim().toLowerCase() &&
    rawPullQuote.trim().toLowerCase() !== article.excerpt.trim().toLowerCase()
      ? rawPullQuote.trim()
      : "";

  const hiPullQuote = (hiT?.pullQuote || article.pullQuoteHi || "").trim();

  const allTagChips = Array.from(
    new Set([article.tag, ...(article.tags ?? [])].filter((t): t is string => Boolean(t?.trim())))
  );

  return (
    <div className="bg-bg pb-24 text-text xl:pb-16">
      <ArticleReadingProgressBar readTimeMinutes={activeReadTime} />

      {isPreview && (
        <div className="border-b border-brand-yellow/50 bg-brand-yellow/15 px-4 py-2.5 text-center text-xs font-bold text-text">
          Editorial Preview Mode ({article.status.toUpperCase()}) — visible only to signed-in
          newsroom editors.{" "}
          <Link href="/admin/articles" className="underline hover:text-brand-blue">
            Back to CMS
          </Link>
        </div>
      )}

      <Container as="article" className="pt-6 md:pt-8">
        <Breadcrumbs
          items={[
            { label: categoryLabel, href: `/${article.category}` },
            { label: localizedArticle.title },
          ]}
        />

        {/* Full-Width Editorial Article Introduction */}
        <header
          key={`hdr-${effectiveLang}`}
          lang={effectiveLang}
          className="animate-lang-swap mt-4 w-full space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link href={`/${article.category}`} className={getPillClassName("red", "sm")}>
                {categoryLabel}
              </Link>
              {localizedArticle.tag && (
                <Link
                  href={`/tag/${slugify(article.tag || localizedArticle.tag)}`}
                  className={getPillClassName("blue", "sm")}
                >
                  {localizedArticle.tag}
                </Link>
              )}
            </div>

            {/* Reader Language Switcher (manual editions, sliding pill, preserves scroll + URL) */}
            {hasEnglish && hasHindi && (
              <div className="flex items-center gap-2">
                {isStacked ? (
                  <a
                    href="#hindi-edition"
                    className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface px-3 py-1 text-xs font-bold text-link hover:border-link"
                  >
                    <Languages className="h-3.5 w-3.5" />
                    <span>English + हिन्दी ↓</span>
                  </a>
                ) : (
                  <div
                    role="group"
                    aria-label="Article language switch"
                    data-testid="article-language-switcher"
                    className="relative grid grid-cols-2 items-center rounded-pill border border-border bg-surface p-0.5 text-xs shadow-card"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-pill bg-brand-blue shadow-xs transition-transform duration-200 ease-[var(--ease-out)] motion-reduce:transition-none",
                        effectiveLang === "hi" ? "translate-x-full" : "translate-x-0"
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => handleArticleLangChange("en")}
                      aria-pressed={effectiveLang === "en"}
                      className={cn(
                        "relative z-10 rounded-pill px-3 py-1 font-bold transition-colors",
                        effectiveLang === "en" ? "text-on-brand" : "text-muted hover:text-text"
                      )}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      lang="hi"
                      onClick={() => handleArticleLangChange("hi")}
                      aria-pressed={effectiveLang === "hi"}
                      className={cn(
                        "relative z-10 rounded-pill px-3 py-1 font-bold transition-colors",
                        effectiveLang === "hi" ? "text-on-brand" : "text-muted hover:text-text"
                      )}
                    >
                      हिन्दी
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {showDirectLanguageFallbackNote && (
            <p
              data-testid="direct-article-lang-note"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-muted"
            >
              <Languages className="h-3.5 w-3.5 text-brand-red" />
              <span>{directFallbackNoteText}</span>
            </p>
          )}

          <h1
            className={cn(
              "font-display text-[32px] leading-[1.06] tracking-tight [text-wrap:balance] text-[var(--heading)] sm:text-[44px] lg:text-[52px] xl:text-[58px]",
              effectiveLang === "hi" && "leading-[1.42] tracking-normal [word-break:normal]"
            )}
          >
            {localizedArticle.title}
          </h1>

          {isAutoTranslatedEdition && (
            <div
              data-testid="auto-translated-badge"
              className="inline-flex flex-wrap items-center gap-2 rounded-pill border border-border bg-surface px-3 py-1 text-xs font-medium text-muted"
            >
              <Languages className="h-3.5 w-3.5 shrink-0 text-brand-blue" />
              <span>
                {originalSourceLang === "en"
                  ? messages.article.autoTranslatedFromEn
                  : messages.article.autoTranslatedFromHi}
              </span>
              {canSwitchToOriginal && (
                <Link
                  href={`/article/${article.slug}?lang=${originalSourceLang}`}
                  onClick={(e) => {
                    e.preventDefault();
                    handleArticleLangChange(originalSourceLang);
                  }}
                  className="font-semibold text-link underline underline-offset-2 hover:opacity-80"
                >
                  {messages.article.readOriginalEdition}
                </Link>
              )}
            </div>
          )}

          {localizedArticle.excerpt?.trim() && (
            <p className="max-w-4xl font-heading text-lg leading-relaxed font-medium text-[var(--text-secondary)] sm:text-[21px]">
              {localizedArticle.excerpt}
            </p>
          )}

          {/* Author & Metadata Strip (Strictly Author Name + "Khabar By GenZ" only) */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-y border-[var(--divider)] py-3.5 text-sm">
            <Link href={`/author/${authorSlug}`} className="group flex items-center gap-3">
              <AuthorAvatar
                src={article.author.avatar}
                name={localizedArticle.authorName}
                size="md"
              />
              <div>
                <p className="font-heading text-sm font-bold text-[var(--heading)] transition-colors group-hover:text-brand-red">
                  {localizedArticle.authorName}
                </p>
                <p className="text-xs font-semibold text-muted">Khabar By GenZ</p>
              </div>
            </Link>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted">
              <span>{formatPublishedDate(article.publishedAt, effectiveLang)}</span>
              {showUpdated && article.updatedAt && (
                <span>
                  {effectiveLang === "hi" ? "अपडेट:" : "Updated"}{" "}
                  {formatPublishedDate(article.updatedAt, effectiveLang)}
                </span>
              )}
              <span>· {formatReadTime(activeReadTime, effectiveLang)}</span>
              {typeof article.views === "number" && article.views > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5" />
                  {article.views.toLocaleString(locale === "hi" ? "hi-IN" : "en-IN")}{" "}
                  {locale === "hi" ? "व्यूज़" : "views"}
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Aligned Responsive Cover Image (tight natural frame for graphics/portraits, edge-aligned 16:9 for photos) */}
        <figure className="mt-6 w-full">
          {useContainedCover ? (
            <div className="mx-auto flex w-fit max-w-full justify-center overflow-hidden rounded-[var(--radius-showcase)] border border-border bg-bg-elevated shadow-card">
              <SafeImage
                src={article.heroImage.src}
                alt={activeCoverAlt}
                width={1200}
                height={800}
                priority
                placeholder={article.heroImage.blurDataURL ? "blur" : undefined}
                blurDataURL={article.heroImage.blurDataURL}
                sizes="(max-width: 768px) 100vw, (max-width: 1280px) 92vw, 1120px"
                onLoad={handleCoverLoad}
                className="block h-auto max-h-[58svh] w-auto max-w-full object-contain"
              />
            </div>
          ) : (
            <div className="skeleton-shimmer relative aspect-[16/9] max-h-[60svh] w-full overflow-hidden rounded-[var(--radius-showcase)] border border-border bg-bg-elevated shadow-card">
              <SafeImage
                src={article.heroImage.src}
                alt={activeCoverAlt}
                fill
                priority
                placeholder={article.heroImage.blurDataURL ? "blur" : undefined}
                blurDataURL={article.heroImage.blurDataURL}
                sizes="(max-width: 768px) 100vw, (max-width: 1280px) 94vw, 1360px"
                onLoad={handleCoverLoad}
                className="object-cover"
                style={{
                  objectPosition: `${article.heroImage.focalPoint.x}% ${article.heroImage.focalPoint.y}%`,
                }}
              />
            </div>
          )}
          {(activeCoverCaption || article.heroImage.credit) && (
            <figcaption
              lang={effectiveLang}
              className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted"
            >
              <span>{activeCoverCaption}</span>
              {article.heroImage.credit && (
                <span className="font-semibold">Credit: {article.heroImage.credit}</span>
              )}
            </figcaption>
          )}
        </figure>

        {/* Balanced Reading Grid (Sidebar starts cleanly below cover image, aligned with body) */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start xl:grid-cols-[56px_minmax(0,1fr)_350px] xl:gap-10">
          {/* Col 1: Desktop Sticky Share / Like Rail */}
          <div className="min-w-0">
            <ArticleEngagementControls
              articleId={article.id}
              slug={article.slug}
              title={localizedArticle.title}
              initialLikes={article.likes ?? 0}
              initialShares={article.shares ?? 0}
              trackView={!isPreview}
            />
          </div>

          {/* Main Reading Column (synchronized reading progress target) */}
          <div
            data-article-progress-target="true"
            className="mx-auto w-full max-w-[720px] min-w-0 space-y-8"
          >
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
            <div lang={effectiveLang}>
              <ArticleRichBody html={activeBodyHtml} locale={effectiveLang} />
            </div>

            {/* Stacked Mode Hindi Edition Directly Below English */}
            {isStacked && (
              <section
                id="hindi-edition"
                lang="hi"
                aria-label="हिंदी संस्करण"
                className="mt-10 space-y-6 border-t-2 border-brand-red/35 pt-8 [overflow-wrap:break-word]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-pill bg-pill-red-bg px-3.5 py-1 text-xs font-bold text-pill-red-text">
                    <Languages className="h-3.5 w-3.5" />
                    हिंदी संस्करण · Hindi Edition
                  </span>
                  <span className="text-xs font-medium text-muted">
                    {formatReadTime(
                      hiT?.readTimeMinutes || computeReadTimeMinutes(hiBody, "hi"),
                      "hi"
                    )}
                  </span>
                </div>

                <h2 className="font-display text-2xl leading-[1.45] tracking-normal text-text sm:text-3xl">
                  {hiTitle}
                </h2>
                {hiT?.source === "auto" && (
                  <p
                    data-testid="auto-translated-badge-stacked"
                    className="inline-flex items-center gap-2 rounded-pill border border-border bg-surface px-3 py-1 text-xs font-medium text-muted"
                  >
                    <Languages className="h-3.5 w-3.5 text-brand-blue" />
                    <span>{messages.article.autoTranslatedFromEn}</span>
                  </p>
                )}
                {hiStandfirst && (
                  <p className="font-heading text-base leading-relaxed font-semibold text-muted sm:text-lg">
                    {hiStandfirst}
                  </p>
                )}

                {hiT?.coverCaption?.trim() && (
                  <p className="text-xs text-muted italic">{hiT.coverCaption}</p>
                )}

                {hiDistinctKeyPoints.length > 0 && (
                  <div className="rounded-2xl border border-brand-blue/25 bg-brand-blue/5 p-5 sm:p-6">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-accent" />
                      <h3 className="font-heading text-base font-bold text-text">मुख्य बिंदु</h3>
                    </div>
                    <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-text">
                      {hiDistinctKeyPoints.map((point, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-red"
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {hiPullQuote && (
                  <blockquote className="rounded-r-2xl border-l-4 border-brand-red bg-surface px-6 py-5 shadow-card">
                    <p className="font-heading text-lg leading-relaxed font-bold text-text">
                      {hiPullQuote}
                    </p>
                  </blockquote>
                )}

                <ArticleRichBody html={hiBody} locale="hi" />
              </section>
            )}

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
                    #{resolveTagDisplayName(tagName, effectiveLang, article.tagsHi)}
                  </Link>
                ))}
              </div>
            )}

            {/* Compact Author Identity Card (Strictly Name + "Khabar By GenZ" only) */}
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <Link href={`/author/${authorSlug}`} className="group flex items-center gap-4">
                  <AuthorAvatar
                    src={article.author.avatar}
                    name={localizedArticle.authorName}
                    size="lg"
                  />
                  <div>
                    <p className="font-heading text-lg font-bold text-[var(--heading)] transition-colors group-hover:text-brand-red">
                      {localizedArticle.authorName}
                    </p>
                    <p className="text-xs font-semibold text-muted">Khabar By GenZ</p>
                  </div>
                </Link>

                <Link
                  href={`/author/${authorSlug}`}
                  className="inline-flex min-h-9 items-center font-heading text-xs font-bold text-link transition-colors hover:underline"
                >
                  {locale === "hi" ? "इस लेखक के अन्य लेख →" : "More from this author →"}
                </Link>
              </div>
            </section>

            {/* Previous / Next Story Preview Cards (stationary thumbnails, non-stretching 2-col grid) */}
            {(filteredAdjacentPrev || filteredAdjacentNext) && (
              <nav
                aria-label="Adjacent category stories"
                className="grid gap-4 border-t border-[var(--divider)] pt-6 sm:grid-cols-2"
              >
                {filteredAdjacentPrev ? (
                  <Link
                    href={`/article/${filteredAdjacentPrev.slug}`}
                    className="group flex items-center gap-3.5 rounded-2xl border border-border bg-surface p-3.5 shadow-card transition-[background-color,border-color,box-shadow] duration-200 hover:border-border-strong hover:bg-[var(--surface-card-hover)]"
                  >
                    <span className="relative aspect-[16/10] w-20 shrink-0 overflow-hidden rounded-[10px] bg-bg-elevated">
                      <AdaptiveEditorialImage
                        article={filteredAdjacentPrev}
                        src={filteredAdjacentPrev.thumbnail.src}
                        alt={filteredAdjacentPrev.thumbnail.alt}
                        blurDataURL={filteredAdjacentPrev.thumbnail.blurDataURL}
                        variant="card"
                        sizes="96px"
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-muted uppercase transition-colors group-hover:text-brand-red">
                        <ArrowLeft className="h-3 w-3 shrink-0" />
                        {locale === "hi" ? "पिछली खबर" : "Previous Story"}
                      </span>
                      <p className="mt-1 line-clamp-2 font-heading text-sm font-bold text-[var(--heading)]">
                        {localized(filteredAdjacentPrev, locale).title}
                      </p>
                      <p className="mt-1 text-[11px] font-medium text-muted">
                        {formatReadTime(filteredAdjacentPrev.readTimeMinutes, locale)}
                      </p>
                    </div>
                  </Link>
                ) : (
                  <div className="hidden sm:block" />
                )}

                {filteredAdjacentNext ? (
                  <Link
                    href={`/article/${filteredAdjacentNext.slug}`}
                    className="group flex items-center gap-3.5 rounded-2xl border border-border bg-surface p-3.5 shadow-card transition-[background-color,border-color,box-shadow] duration-200 hover:border-border-strong hover:bg-[var(--surface-card-hover)]"
                  >
                    <div className="min-w-0 flex-1 text-right">
                      <span className="inline-flex items-center justify-end gap-1 text-[11px] font-bold text-muted uppercase transition-colors group-hover:text-brand-red">
                        {locale === "hi" ? "अगली खबर" : "Next Story"}
                        <ArrowRight className="h-3 w-3 shrink-0" />
                      </span>
                      <p className="mt-1 line-clamp-2 font-heading text-sm font-bold text-[var(--heading)]">
                        {localized(filteredAdjacentNext, locale).title}
                      </p>
                      <p className="mt-1 text-[11px] font-medium text-muted">
                        {formatReadTime(filteredAdjacentNext.readTimeMinutes, locale)}
                      </p>
                    </div>
                    <span className="relative aspect-[16/10] w-20 shrink-0 overflow-hidden rounded-[10px] bg-bg-elevated">
                      <AdaptiveEditorialImage
                        article={filteredAdjacentNext}
                        src={filteredAdjacentNext.thumbnail.src}
                        alt={filteredAdjacentNext.thumbnail.alt}
                        blurDataURL={filteredAdjacentNext.thumbnail.blurDataURL}
                        variant="card"
                        sizes="96px"
                      />
                    </span>
                  </Link>
                ) : (
                  <div className="hidden sm:block" />
                )}
              </nav>
            )}

            {/* Compact Branded Reader / Tips CTA (surface-brand-navy guarantees high contrast in Light & Dark) */}
            <section className="surface-brand-navy flex flex-wrap items-center justify-between gap-4 rounded-card border border-[var(--border)] bg-[var(--bg)] p-6 text-[var(--text)] shadow-card sm:p-7">
              <div className="space-y-2">
                <Logo variant="mic" size={34} />
                <h2 className="font-heading text-xl font-bold text-[var(--heading)]">
                  {locale === "hi"
                    ? "कोई ग्राउंड स्टोरी या न्यूज़ टिप साझा करनी है?"
                    : "Got a ground report or newsroom tip?"}
                </h2>
                <p className="max-w-lg text-sm leading-relaxed text-[var(--text-secondary)]">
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

          {/* Sticky Editorial Discovery Sidebar */}
          <aside className="space-y-6 lg:sticky lg:top-[152px] lg:self-start">
            {activeToc.length >= 2 && (
              <div className="hidden rounded-2xl border border-border bg-surface p-5 shadow-card lg:block">
                <div className="flex items-center gap-2 border-b border-[var(--divider)] pb-3">
                  <List className="h-4 w-4 text-brand-blue" />
                  <h2 className="font-heading text-sm font-bold tracking-wide text-[var(--heading)] uppercase">
                    {locale === "hi" ? "इस रिपोर्ट में" : "In This Story"}
                  </h2>
                </div>
                <ul className="mt-3 space-y-2 text-xs">
                  {activeToc.map((heading) => (
                    <li key={heading.id} className={heading.level === 3 ? "pl-3" : ""}>
                      <a
                        href={`#${heading.id}`}
                        className="block leading-snug text-muted transition-colors hover:text-link"
                      >
                        {heading.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Trending Now Editorial Panel */}
            <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
              <div className="flex items-center gap-2 border-b border-[var(--divider)] pb-3">
                <TrendingUp className="h-4 w-4 text-brand-red" />
                <h2 className="font-heading text-sm font-bold tracking-wide text-[var(--heading)] uppercase">
                  {locale === "hi" ? "ट्रेंडिंग खबरें" : "Trending Now"}
                </h2>
              </div>
              {filteredTrending.length === 0 ? (
                <p className="mt-3 text-xs text-muted">
                  {locale === "hi"
                    ? "अभी कोई अन्य ट्रेंडिंग स्टोरी नहीं है।"
                    : "No other trending stories published yet."}
                </p>
              ) : (
                <ol className="mt-3 divide-y divide-[var(--divider)]">
                  {filteredTrending.map((item, idx) => (
                    <li key={item.id} className="py-3 first:pt-1 last:pb-0">
                      <Link href={`/article/${item.slug}`} className="group flex items-start gap-3">
                        <span className="mt-0.5 font-display text-xl leading-none text-brand-red/75 transition-colors group-hover:text-brand-red">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 font-heading text-[13.5px] leading-snug font-bold text-[var(--heading)] transition-colors group-hover:text-brand-red">
                            {localized(item, locale).title}
                          </p>
                          <p className="mt-1 text-[11px] font-medium text-muted">
                            {resolveCategoryDisplayName(
                              item.category,
                              locale,
                              activeCategories,
                              messages.categories
                            )}{" "}
                            · {formatReadTime(item.readTimeMinutes, locale)}
                          </p>
                        </div>
                        <span className="relative aspect-[16/10] w-16 shrink-0 overflow-hidden rounded-[8px] bg-bg-elevated">
                          <AdaptiveEditorialImage
                            article={item}
                            src={item.thumbnail.src}
                            alt={item.thumbnail.alt}
                            blurDataURL={item.thumbnail.blurDataURL}
                            variant="card"
                            sizes="80px"
                          />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {/* Coverage Beats Compact Links */}
            <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
              <h2 className="border-b border-[var(--divider)] pb-3 font-heading text-sm font-bold tracking-wide text-[var(--heading)] uppercase">
                {locale === "hi" ? "सभी अनुभाग" : "Coverage Beats"}
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {activeCategories
                  .filter((c) => c.showInNav !== false)
                  .map((cat) => (
                    <Link
                      key={cat.slug}
                      href={`/${cat.slug}`}
                      className="rounded-pill border border-border bg-bg px-3 py-1 text-xs font-semibold text-text transition-colors hover:border-border-strong hover:text-brand-red"
                    >
                      {resolveCategoryDisplayName(
                        cat.slug,
                        locale,
                        activeCategories,
                        messages.categories
                      )}
                    </Link>
                  ))}
              </div>
            </div>
          </aside>
        </div>

        {/* Full-Width Recommendation Rails (Deduplicated so Related & More in Category never repeat) */}
        {filteredRelated.length > 0 && (
          <section className="mt-12 border-t border-[var(--divider)] pt-10">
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
            <Carousel
              ariaLabel={locale === "hi" ? "संबंधित खबरें" : "Related Stories"}
              itemCount={filteredRelated.length}
              variant="articles"
              controlsPlacement="top-right"
              showDots
              dotColor="blue"
            >
              {filteredRelated.slice(0, 6).map((rel) => (
                <ArticleCard
                  key={rel.id}
                  article={rel}
                  badgeLabel={
                    localized(rel, locale).tag ||
                    resolveCategoryDisplayName(
                      rel.category,
                      locale,
                      activeCategories,
                      messages.categories
                    )
                  }
                  pillVariant="white-blue"
                  className="h-full"
                />
              ))}
            </Carousel>
          </section>
        )}

        {distinctMoreInCategory.length > 0 && (
          <section className="mt-12 border-t border-[var(--divider)] pt-10">
            <SectionHeader
              title={locale === "hi" ? `${categoryLabel} से और खबरें` : `More in ${categoryLabel}`}
              subtitle={
                locale === "hi"
                  ? "ताज़ा रिपोर्ट्स और विश्लेषण देखें"
                  : "Browse more dispatches from this beat"
              }
              actionHref={`/${article.category}`}
              actionLabel={messages.actions.viewAll}
              headingId="more-in-category-heading"
              className="mb-8"
            />
            <Carousel
              ariaLabel={`More in ${categoryLabel}`}
              itemCount={distinctMoreInCategory.length}
              variant="articles"
              controlsPlacement="top-right"
              showDots
              dotColor="blue"
            >
              {distinctMoreInCategory.map((item) => (
                <ArticleCard
                  key={item.id}
                  article={item}
                  badgeLabel={localized(item, locale).tag || categoryLabel}
                  pillVariant="white-blue"
                  className="h-full"
                />
              ))}
            </Carousel>
          </section>
        )}
      </Container>
    </div>
  );
}
