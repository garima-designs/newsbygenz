"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Globe,
  Monitor,
  RotateCcw,
  Search,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { generateAutoSeoMeta, slugifyEditorialHeadline, stripHtmlToText } from "@/lib/editorial";
import { extractEmbeddedArticleRefsFromHtml } from "@/lib/editorialLinks";
import { SITE_CONFIG } from "@/lib/site.config";
import { cn } from "@/lib/utils";

type CheckStatus = "good" | "improve" | "attention";

interface ChecklistItem {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
}

export interface AdvancedSeoPanelProps {
  mode: "create" | "edit";
  articleStatus: "draft" | "published" | "scheduled" | "archived";
  currentUserRole: "super_admin" | "editor" | "author";
  activeLang: "en" | "hi";
  headlineEn: string;
  headlineHi: string;
  excerptEn: string;
  excerptHi: string;
  bodyEn: string;
  bodyHi: string;
  slug: string;
  category: string;
  tags: string[];
  readTimeMinutes: number;
  heroImageSrc: string;
  heroImageAltEn: string;
  heroImageAltHi: string;
  seoEn: {
    title: string;
    description: string;
    ogTitle?: string;
    ogDescription?: string;
    ogImage?: string;
    focusKeyword?: string;
    keywords?: string[];
    canonicalUrl?: string;
  };
  seoHi: {
    seoTitle: string;
    seoDescription: string;
    seoOgTitle?: string;
    seoOgDescription?: string;
    focusKeyword?: string;
    keywords?: string[];
  };
  onChangeSlug: (nextSlug: string) => void;
  onChangeHeroAlt: (lang: "en" | "hi", val: string) => void;
  onChangeSeoEn: (patch: Partial<AdvancedSeoPanelProps["seoEn"]>) => void;
  onChangeSeoHi: (patch: Partial<AdvancedSeoPanelProps["seoHi"]>) => void;
}

function StatusIcon({ status }: { status: CheckStatus }) {
  if (status === "good") return <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />;
  if (status === "improve") return <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-500" />;
  return <AlertCircle className="h-3.5 w-3.5 shrink-0 text-brand-red" />;
}

export function AdvancedSeoPanel({
  mode,
  articleStatus,
  currentUserRole,
  activeLang,
  headlineEn,
  headlineHi,
  excerptEn,
  excerptHi,
  bodyEn,
  bodyHi,
  slug,
  category,
  tags,
  readTimeMinutes,
  heroImageSrc,
  heroImageAltEn,
  heroImageAltHi,
  seoEn,
  seoHi,
  onChangeSlug,
  onChangeHeroAlt,
  onChangeSeoEn,
  onChangeSeoHi,
}: AdvancedSeoPanelProps) {
  const [open, setOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [keywordInput, setKeywordInput] = useState("");

  const isHi = activeLang === "hi";
  const isPublished = articleStatus === "published";
  const canEditSlug = mode === "create" || !isPublished || currentUserRole === "super_admin";
  const canEditCanonical = currentUserRole === "super_admin";

  const autoEn = useMemo(
    () =>
      generateAutoSeoMeta({
        title: headlineEn,
        standfirst: excerptEn,
        body: bodyEn,
      }),
    [headlineEn, excerptEn, bodyEn]
  );

  const autoHi = useMemo(
    () =>
      generateAutoSeoMeta({
        title: headlineHi,
        standfirst: excerptHi,
        body: bodyHi,
      }),
    [headlineHi, excerptHi, bodyHi]
  );

  const effectiveHeadline = isHi ? headlineHi || headlineEn : headlineEn || headlineHi;
  const effectiveTitle = isHi
    ? seoHi.seoTitle.trim() || autoHi.seoTitle || headlineHi || headlineEn
    : seoEn.title.trim() || autoEn.seoTitle || headlineEn || headlineHi;
  const effectiveDesc = isHi
    ? seoHi.seoDescription.trim() || autoHi.seoDescription || excerptHi || excerptEn
    : seoEn.description.trim() || autoEn.seoDescription || excerptEn || excerptHi;
  const effectiveAlt = isHi ? heroImageAltHi : heroImageAltEn;
  const effectiveFocusKw = isHi ? seoHi.focusKeyword || "" : seoEn.focusKeyword || "";
  const effectiveKeywords = useMemo(
    () => (isHi ? seoHi.keywords || [] : seoEn.keywords || []),
    [isHi, seoHi.keywords, seoEn.keywords]
  );
  const effectiveOgTitle = isHi ? seoHi.seoOgTitle || "" : seoEn.ogTitle || "";
  const effectiveOgDesc = isHi ? seoHi.seoOgDescription || "" : seoEn.ogDescription || "";

  const displaySlug =
    slug.trim() || slugifyEditorialHeadline(headlineEn, headlineHi) || "article-slug";
  const previewUrl =
    isHi && headlineHi.trim()
      ? `${SITE_CONFIG.url}/article/${displaySlug}?lang=hi`
      : `${SITE_CONFIG.url}/article/${displaySlug}`;

  const activeBodyHtml = isHi ? bodyHi : bodyEn;
  const bodyPlainText = useMemo(() => stripHtmlToText(activeBodyHtml), [activeBodyHtml]);
  const refs = useMemo(() => extractEmbeddedArticleRefsFromHtml(activeBodyHtml), [activeBodyHtml]);

  const checklist = useMemo<ChecklistItem[]>(() => {
    const items: ChecklistItem[] = [];
    const titleLen = effectiveTitle.trim().length;
    const descLen = effectiveDesc.trim().length;
    const kw = effectiveFocusKw.trim().toLowerCase();
    const hasEnReady = Boolean(headlineEn.trim() && stripHtmlToText(bodyEn).length >= 30);
    const hasHiReady = Boolean(headlineHi.trim() && stripHtmlToText(bodyHi).length >= 30);

    items.push({
      id: "headline",
      label: "Headline availability",
      status:
        effectiveHeadline.trim().length >= 12
          ? "good"
          : effectiveHeadline.trim()
            ? "improve"
            : "attention",
      detail: effectiveHeadline.trim()
        ? `${effectiveHeadline.trim().length} chars`
        : "Missing headline",
    });
    items.push({
      id: "seo-title",
      label: "SEO title",
      status: titleLen >= 20 && titleLen <= 70 ? "good" : titleLen > 0 ? "improve" : "attention",
      detail: titleLen > 0 ? `${titleLen} chars (auto or custom)` : "Empty",
    });
    items.push({
      id: "meta-desc",
      label: "Meta description",
      status: descLen >= 70 && descLen <= 170 ? "good" : descLen > 0 ? "improve" : "attention",
      detail: descLen > 0 ? `${descLen} chars` : "Empty",
    });
    if (kw) {
      const inTitle = effectiveTitle.toLowerCase().includes(kw);
      const inBody = bodyPlainText.toLowerCase().includes(kw);
      items.push({
        id: "focus-kw",
        label: "Focus keyword usage",
        status: inTitle && inBody ? "good" : inTitle || inBody ? "improve" : "attention",
        detail:
          inTitle && inBody
            ? "Present in title & body"
            : inTitle
              ? "In title only"
              : inBody
                ? "In body only"
                : "Not found yet",
      });
    }
    items.push({
      id: "cover",
      label: "Cover image",
      status: heroImageSrc.trim() ? "good" : "attention",
      detail: heroImageSrc.trim() ? "Attached" : "Required before publish",
    });
    items.push({
      id: "alt",
      label: "Cover ALT text",
      status:
        effectiveAlt.trim().length >= 5 ? "good" : heroImageSrc.trim() ? "improve" : "attention",
      detail: effectiveAlt.trim() ? "Provided" : "Auto-derived from headline",
    });
    items.push({
      id: "headings",
      label: "Heading structure",
      status:
        refs.headingCount > 0 && !refs.hasHeadingOrderIssue
          ? "good"
          : refs.hasHeadingOrderIssue
            ? "improve"
            : "improve",
      detail:
        refs.headingCount === 0
          ? "Add H2/H3 sections for scannability"
          : refs.hasHeadingOrderIssue
            ? `${refs.headingCount} headings (check H2→H3 order)`
            : `${refs.headingCount} structured headings`,
    });
    items.push({
      id: "internal-links",
      label: "Internal links",
      status: refs.internalLinkCount >= 1 ? "good" : "improve",
      detail:
        refs.internalLinkCount >= 1
          ? `${refs.internalLinkCount} in body`
          : "Optional — add relevant links",
    });
    items.push({
      id: "also-read",
      label: "Also Read blocks",
      status: refs.alsoReadCount >= 1 ? "good" : "improve",
      detail:
        refs.alsoReadCount >= 1 ? `${refs.alsoReadCount} block(s)` : "Optional editorial pointer",
    });
    items.push({
      id: "tags",
      label: "Article tags",
      status: tags.length >= 2 ? "good" : tags.length === 1 ? "improve" : "improve",
      detail: tags.length > 0 ? `${tags.length} tag(s)` : "Add relevant topic tags",
    });
    items.push({
      id: "category",
      label: "Category assigned",
      status: category.trim() ? "good" : "attention",
      detail: category.trim() || "Select category",
    });
    items.push({
      id: "read-time",
      label: "Reading time",
      status: readTimeMinutes >= 1 ? "good" : "improve",
      detail: `${Math.max(1, readTimeMinutes)} min read`,
    });
    items.push({
      id: "slug",
      label: "Valid URL slug",
      status: /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(displaySlug) ? "good" : "attention",
      detail: `/article/${displaySlug}`,
    });
    items.push({
      id: "bilingual",
      label: "Bilingual readiness",
      status:
        hasEnReady && hasHiReady ? "good" : hasEnReady || hasHiReady ? "improve" : "attention",
      detail:
        hasEnReady && hasHiReady
          ? "EN + HI ready"
          : hasEnReady
            ? "EN ready (HI auto-translates on publish)"
            : hasHiReady
              ? "HI ready (EN auto-translates on publish)"
              : "Draft incomplete",
    });

    return items;
  }, [
    effectiveTitle,
    effectiveDesc,
    effectiveFocusKw,
    effectiveHeadline,
    effectiveAlt,
    heroImageSrc,
    bodyPlainText,
    refs,
    tags,
    category,
    readTimeMinutes,
    displaySlug,
    headlineEn,
    headlineHi,
    bodyEn,
    bodyHi,
  ]);

  const goodCount = checklist.filter((i) => i.status === "good").length;

  function addEditorialKeyword(raw: string) {
    const clean = raw.trim().replace(/\s+/g, " ");
    if (!clean) return;
    if (effectiveKeywords.some((k) => k.toLowerCase() === clean.toLowerCase())) {
      setKeywordInput("");
      return;
    }
    const next = [...effectiveKeywords, clean].slice(0, 20);
    if (isHi) onChangeSeoHi({ keywords: next });
    else onChangeSeoEn({ keywords: next });
    setKeywordInput("");
  }

  return (
    <div className="rounded-2xl border border-border bg-[var(--admin-card)] p-4 shadow-card">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between text-xs font-semibold text-text hover:text-brand-blue"
      >
        <span className="inline-flex items-center gap-1.5">
          <Search className="h-3.5 w-3.5 text-brand-blue" />
          <span>Advanced SEO</span>
          <span className="rounded-pill bg-surface-muted px-2 py-0.5 text-[10px] font-bold text-muted">
            {isHi ? "HI" : "EN"} · {goodCount}/{checklist.length} good
          </span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-muted transition-transform duration-150",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <div className="mt-3.5 space-y-4 border-t border-border pt-3.5 text-xs">
          <p className="rounded-xl bg-brand-blue/5 px-3 py-2 text-[11px] text-muted">
            <Sparkles className="mr-1 inline h-3.5 w-3.5 text-brand-blue" />
            Automatic SEO is active by default. Every field below is optional — leave blank to use
            auto-generated metadata for <strong>{isHi ? "Hindi" : "English"}</strong>.
          </p>

          {/* Real-time Google Search Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-text">
                Search Snippet Preview (not a live Google result)
              </span>
              <div className="inline-flex rounded-lg border border-border bg-bg p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewDevice("desktop")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold",
                    previewDevice === "desktop"
                      ? "bg-brand-blue text-on-brand"
                      : "text-muted hover:text-text"
                  )}
                >
                  <Monitor className="h-3 w-3" /> Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice("mobile")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold",
                    previewDevice === "mobile"
                      ? "bg-brand-blue text-on-brand"
                      : "text-muted hover:text-text"
                  )}
                >
                  <Smartphone className="h-3 w-3" /> Mobile
                </button>
              </div>
            </div>
            <div
              className={cn(
                "rounded-xl border border-border bg-bg p-3.5",
                previewDevice === "mobile" && "max-w-[360px]"
              )}
            >
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-muted text-muted">
                  <Globe className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold text-text">{SITE_CONFIG.name}</p>
                  <p className="truncate text-[10px] text-muted">{previewUrl}</p>
                </div>
              </div>
              <p className="mt-1.5 line-clamp-2 text-[15px] leading-snug font-medium text-[#1a0dab] dark:text-[#8ab4f8]">
                {effectiveTitle || "Article headline preview"}
              </p>
              <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-muted">
                {effectiveDesc || "Summary description preview appears here."}
              </p>
            </div>
          </div>

          {/* Optional Metadata Fields */}
          <div className="space-y-3">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="adv-seo-title" className="text-[11px] font-semibold text-text">
                  SEO Title ({isHi ? "Hindi" : "English"})
                </label>
                <div className="flex items-center gap-2 text-[10px] text-muted">
                  <span>{effectiveTitle.length} chars</span>
                  {(isHi ? seoHi.seoTitle : seoEn.title) && (
                    <button
                      type="button"
                      onClick={() =>
                        isHi ? onChangeSeoHi({ seoTitle: "" }) : onChangeSeoEn({ title: "" })
                      }
                      className="inline-flex items-center gap-0.5 font-semibold text-brand-blue hover:underline"
                    >
                      <RotateCcw className="h-2.5 w-2.5" /> Reset
                    </button>
                  )}
                </div>
              </div>
              <input
                id="adv-seo-title"
                value={isHi ? seoHi.seoTitle : seoEn.title}
                onChange={(e) =>
                  isHi
                    ? onChangeSeoHi({ seoTitle: e.target.value })
                    : onChangeSeoEn({ title: e.target.value })
                }
                placeholder={
                  isHi ? autoHi.seoTitle || "Auto-generated" : autoEn.seoTitle || "Auto-generated"
                }
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="adv-seo-desc" className="text-[11px] font-semibold text-text">
                  Meta Description ({isHi ? "Hindi" : "English"})
                </label>
                <div className="flex items-center gap-2 text-[10px] text-muted">
                  <span>{effectiveDesc.length} chars</span>
                  {(isHi ? seoHi.seoDescription : seoEn.description) && (
                    <button
                      type="button"
                      onClick={() =>
                        isHi
                          ? onChangeSeoHi({ seoDescription: "" })
                          : onChangeSeoEn({ description: "" })
                      }
                      className="inline-flex items-center gap-0.5 font-semibold text-brand-blue hover:underline"
                    >
                      <RotateCcw className="h-2.5 w-2.5" /> Reset
                    </button>
                  )}
                </div>
              </div>
              <textarea
                id="adv-seo-desc"
                rows={2}
                value={isHi ? seoHi.seoDescription : seoEn.description}
                onChange={(e) =>
                  isHi
                    ? onChangeSeoHi({ seoDescription: e.target.value })
                    : onChangeSeoEn({ description: e.target.value })
                }
                placeholder={
                  isHi
                    ? autoHi.seoDescription || "Auto-generated"
                    : autoEn.seoDescription || "Auto-generated"
                }
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
              />
            </div>

            <div>
              <label
                htmlFor="adv-focus-kw"
                className="mb-1 block text-[11px] font-semibold text-text"
              >
                Focus Keyword (editorial guidance only)
              </label>
              <input
                id="adv-focus-kw"
                value={effectiveFocusKw}
                onChange={(e) =>
                  isHi
                    ? onChangeSeoHi({ focusKeyword: e.target.value })
                    : onChangeSeoEn({ focusKeyword: e.target.value })
                }
                placeholder="Optional primary topic phrase"
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
              />
            </div>

            <div>
              <label
                htmlFor="adv-extra-kw"
                className="mb-1 block text-[11px] font-semibold text-text"
              >
                Additional Editorial Keywords
              </label>
              {effectiveKeywords.length > 0 && (
                <div className="mb-1.5 flex flex-wrap gap-1">
                  {effectiveKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1 rounded-pill bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-text"
                    >
                      {kw}
                      <button
                        type="button"
                        onClick={() => {
                          const next = effectiveKeywords.filter((item) => item !== kw);
                          if (isHi) onChangeSeoHi({ keywords: next });
                          else onChangeSeoEn({ keywords: next });
                        }}
                        className="text-muted hover:text-brand-red"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex gap-1.5">
                <input
                  id="adv-extra-kw"
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addEditorialKeyword(keywordInput);
                    }
                  }}
                  placeholder="Type keyword and press Enter..."
                  className="flex-1 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-1.5 text-xs text-text"
                />
                <button
                  type="button"
                  onClick={() => addEditorialKeyword(keywordInput)}
                  className="rounded-xl border border-border px-2.5 py-1.5 text-[11px] font-semibold text-text hover:border-brand-blue"
                >
                  Add
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="adv-cover-alt"
                className="mb-1 block text-[11px] font-semibold text-text"
              >
                Cover Image ALT Text ({isHi ? "Hindi" : "English"})
              </label>
              <input
                id="adv-cover-alt"
                value={effectiveAlt}
                onChange={(e) => onChangeHeroAlt(activeLang, e.target.value)}
                placeholder="Describe the photograph for accessibility & SEO"
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
              />
            </div>

            {canEditSlug && (
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="adv-slug" className="text-[11px] font-semibold text-text">
                    URL Slug {isPublished && "(permanent 301 redirect created on change)"}
                  </label>
                  <button
                    type="button"
                    onClick={() => onChangeSlug(slugifyEditorialHeadline(headlineEn, headlineHi))}
                    className="text-[10px] font-semibold text-brand-blue hover:underline"
                  >
                    Auto-generate
                  </button>
                </div>
                <input
                  id="adv-slug"
                  value={slug}
                  onChange={(e) => onChangeSlug(e.target.value.toLowerCase())}
                  placeholder="auto-generated-from-headline"
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 font-mono text-xs text-text"
                />
              </div>
            )}

            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="adv-og-title"
                  className="mb-1 block text-[11px] font-semibold text-text"
                >
                  Social Share Title
                </label>
                <input
                  id="adv-og-title"
                  value={effectiveOgTitle}
                  onChange={(e) =>
                    isHi
                      ? onChangeSeoHi({ seoOgTitle: e.target.value })
                      : onChangeSeoEn({ ogTitle: e.target.value })
                  }
                  placeholder="Defaults to SEO title"
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-1.5 text-xs text-text"
                />
              </div>
              <div>
                <label
                  htmlFor="adv-og-desc"
                  className="mb-1 block text-[11px] font-semibold text-text"
                >
                  Social Share Description
                </label>
                <input
                  id="adv-og-desc"
                  value={effectiveOgDesc}
                  onChange={(e) =>
                    isHi
                      ? onChangeSeoHi({ seoOgDescription: e.target.value })
                      : onChangeSeoEn({ ogDescription: e.target.value })
                  }
                  placeholder="Defaults to meta desc"
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-1.5 text-xs text-text"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="adv-og-img"
                className="mb-1 block text-[11px] font-semibold text-text"
              >
                Social Share Image URL (optional override)
              </label>
              <input
                id="adv-og-img"
                type="url"
                value={seoEn.ogImage || ""}
                onChange={(e) => onChangeSeoEn({ ogImage: e.target.value })}
                placeholder="Defaults to cover image"
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-1.5 text-xs text-text"
              />
            </div>

            {canEditCanonical && (
              <div>
                <label
                  htmlFor="adv-canonical"
                  className="mb-1 block text-[11px] font-semibold text-text"
                >
                  Canonical URL Override (Super Admin only)
                </label>
                <input
                  id="adv-canonical"
                  type="url"
                  value={seoEn.canonicalUrl || ""}
                  onChange={(e) => onChangeSeoEn({ canonicalUrl: e.target.value })}
                  placeholder={previewUrl}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-1.5 text-xs text-text"
                />
              </div>
            )}
          </div>

          {/* Informational Editorial SEO Health Checklist */}
          <div className="space-y-2 border-t border-border pt-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-text">
                Internal Editorial SEO Checklist
              </span>
              <span className="text-[10px] font-semibold text-muted">
                {goodCount}/{checklist.length} good · Advisory only
              </span>
            </div>
            <ul className="space-y-1.5">
              {checklist.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-bg/60 px-2.5 py-1.5 text-[11px]"
                >
                  <span className="inline-flex items-center gap-1.5 font-medium text-text">
                    <StatusIcon status={item.status} />
                    {item.label}
                  </span>
                  <span className="truncate text-[10px] text-muted">{item.detail}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
