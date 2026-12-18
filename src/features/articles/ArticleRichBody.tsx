"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { parseEmbedInput } from "@/lib/embeds";
import { cn } from "@/lib/utils";
import { splitArticleHtmlBlocks } from "./articleRichBody.utils";
import { GalleryBlockRenderer } from "./GalleryBlockRenderer";
import { SocialEmbedRenderer } from "./SocialEmbedRenderer";

interface ArticleRichBodyProps {
  html: string;
  locale?: "en" | "hi";
  className?: string;
}

function getWidthAlignClass(align?: string, size?: string): { wrap: string; maxW: string } {
  const maxW =
    size === "sm"
      ? "max-w-sm"
      : size === "md"
        ? "max-w-lg"
        : size === "lg"
          ? "max-w-2xl"
          : "w-full";
  const wrap =
    align === "left"
      ? "mr-auto"
      : align === "right"
        ? "ml-auto"
        : align === "center"
          ? "mx-auto"
          : "w-full";
  return { wrap, maxW };
}

/**
 * Shared rich-article renderer used by BOTH `/article/[slug]` and Editor live preview.
 * Renders sanitized HTML chunks, normalized embeds, galleries, video/audio, callouts,
 * FAQs, timelines, stats, related cards, footnotes, and subscribe CTAs identically.
 */
export function ArticleRichBody({ html, locale = "en", className }: ArticleRichBodyProps) {
  const segments = splitArticleHtmlBlocks(html);
  const firstHtmlIdx = segments.findIndex((seg) => seg.kind === "html");

  return (
    <div
      className={cn(
        "article-prose max-w-[720px] space-y-5 font-sans text-[17px] leading-[1.76] text-[var(--text-body)] sm:text-[19px] sm:leading-[1.8]",
        locale === "hi" && "leading-[1.85]",
        "[&_.article-prose-chunk_a]:font-semibold [&_.article-prose-chunk_a]:text-link [&_.article-prose-chunk_a]:underline",
        "[&_blockquote]:my-6 [&_blockquote]:rounded-r-xl [&_blockquote]:border-l-4 [&_blockquote]:border-brand-red [&_blockquote]:bg-surface [&_blockquote]:px-5 [&_blockquote]:py-4 [&_blockquote]:font-heading [&_blockquote]:text-lg [&_blockquote]:text-text [&_blockquote]:italic",
        "[&_code]:rounded [&_code]:bg-surface-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.88em] [&_code]:text-text",
        "[&_pre]:my-5 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-border [&_pre]:bg-surface [&_pre]:p-4 [&_pre]:text-sm [&_pre]:text-text",
        "[&_h2]:mt-8 [&_h2]:scroll-mt-44 [&_h2]:font-heading [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-text",
        "[&_h3]:mt-6 [&_h3]:scroll-mt-44 [&_h3]:font-heading [&_h3]:text-xl [&_h3]:font-bold [&_h3]:text-text",
        "[&_h4]:mt-5 [&_h4]:scroll-mt-44 [&_h4]:font-heading [&_h4]:text-lg [&_h4]:font-bold [&_h4]:text-text",
        "[&_iframe]:my-6 [&_iframe]:aspect-video [&_iframe]:w-full [&_iframe]:rounded-xl",
        "[&_.kbg-inline-figure_img]:mx-auto [&_.kbg-inline-figure_img]:my-0 [&_.kbg-inline-figure_img]:h-auto [&_.kbg-inline-figure_img]:max-h-[78svh] [&_.kbg-inline-figure_img]:w-auto [&_.kbg-inline-figure_img]:max-w-full [&_.kbg-inline-figure_img]:object-contain [&_.kbg-inline-figure[data-align='center']]:mx-auto [&_.kbg-inline-figure[data-align='left']]:mr-auto [&_.kbg-inline-figure[data-align='right']]:ml-auto [&_.kbg-inline-figure[data-size='lg']]:max-w-2xl [&_.kbg-inline-figure[data-size='md']]:max-w-md [&_.kbg-inline-figure[data-size='sm']]:max-w-xs [&_figure]:my-6 [&_figure_figcaption]:mt-2 [&_figure_figcaption]:text-center [&_figure_figcaption]:text-xs [&_figure_figcaption]:text-muted",
        "[&_img]:mx-auto [&_img]:my-5 [&_img]:block [&_img]:h-auto [&_img]:max-h-[78svh] [&_img]:w-auto [&_img]:max-w-full [&_img]:rounded-xl [&_img]:object-contain [&_img[data-align='center']]:mx-auto [&_img[data-align='left']]:mr-auto [&_img[data-align='left']]:ml-0 [&_img[data-align='right']]:mr-0 [&_img[data-align='right']]:ml-auto [&_img[data-size='lg']]:max-w-2xl [&_img[data-size='md']]:max-w-md [&_img[data-size='sm']]:max-w-xs",
        "[&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6",
        "[&_li[data-type='taskItem']]:flex [&_li[data-type='taskItem']]:items-start [&_li[data-type='taskItem']]:gap-2 [&_ul[data-type='taskList']]:list-none [&_ul[data-type='taskList']]:pl-1",
        "[&_table]:my-6 [&_table]:w-full [&_table]:border-collapse [&_table]:overflow-x-auto [&_table]:text-sm [&_td]:border [&_td]:border-border [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:border-border [&_th]:bg-surface-muted/60 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-bold",
        "[&_hr]:my-8 [&_hr]:border-border",
        className
      )}
    >
      {segments.map((seg, idx) => {
        if (seg.kind === "html") {
          const firstPlainChar = seg.html
            .replace(/<[^>]*>/g, " ")
            .trim()
            .charAt(0);
          const isLatinDropCap =
            locale === "en" && idx === firstHtmlIdx && /^[A-Za-z]$/.test(firstPlainChar);
          return (
            <div
              key={`html-${idx}`}
              className={cn(
                "article-prose-chunk space-y-5",
                isLatinDropCap &&
                  "md:[&>p:first-of-type::first-letter]:float-left md:[&>p:first-of-type::first-letter]:mt-[0.04em] md:[&>p:first-of-type::first-letter]:mr-[0.08em] md:[&>p:first-of-type::first-letter]:font-heading md:[&>p:first-of-type::first-letter]:text-[3.1rem] md:[&>p:first-of-type::first-letter]:leading-[0.82] md:[&>p:first-of-type::first-letter]:font-extrabold md:[&>p:first-of-type::first-letter]:text-accent"
              )}
              dangerouslySetInnerHTML={{ __html: seg.html }}
            />
          );
        }

        if (seg.kind === "embed") {
          return (
            <SocialEmbedRenderer
              key={`embed-${idx}-${seg.id}`}
              provider={seg.provider}
              url={seg.url}
              id={seg.id}
              iframeSrc={seg.iframeSrc}
              embedType={seg.embedType}
              aspectRatio={seg.aspectRatio}
              caption={seg.caption}
              align={seg.align}
              width={seg.width}
            />
          );
        }

        if (seg.kind === "video") {
          const maybeEmbed = parseEmbedInput(seg.url);
          if (maybeEmbed && maybeEmbed.embedType !== "link-card") {
            return (
              <SocialEmbedRenderer
                key={`vid-embed-${idx}`}
                provider={maybeEmbed.provider}
                url={maybeEmbed.url}
                id={maybeEmbed.id}
                iframeSrc={maybeEmbed.iframeSrc}
                embedType={maybeEmbed.embedType}
                aspectRatio={maybeEmbed.aspectRatio}
                caption={seg.caption}
                align={seg.align}
                width={seg.width}
              />
            );
          }

          const { wrap, maxW } = getWidthAlignClass(seg.align, seg.width);
          return (
            <figure key={`video-${idx}`} className={cn("my-6", wrap, maxW)}>
              <div className="overflow-hidden rounded-2xl border border-border bg-bg-elevated shadow-card">
                <video
                  src={seg.url}
                  controls
                  playsInline
                  preload="metadata"
                  className="aspect-video w-full"
                />
              </div>
              {seg.caption && (
                <figcaption className="mt-2 text-center text-xs text-muted">
                  {seg.caption}
                </figcaption>
              )}
            </figure>
          );
        }

        if (seg.kind === "gallery") {
          return (
            <GalleryBlockRenderer
              key={`gallery-${idx}`}
              items={seg.items}
              layout={seg.layout}
              caption={seg.caption}
            />
          );
        }

        // Phase 5 rich blocks fallback / renderer (`generic-block`)
        const b = seg.blockType;
        if (b === "audio") {
          const url = seg.attrs["data-url"] || "";
          const title = seg.attrs["data-title"] || "Audio Report";
          return (
            <div
              key={`audio-${idx}`}
              className="my-6 rounded-2xl border border-border bg-surface p-4 shadow-card"
            >
              <p className="mb-2 text-xs font-bold tracking-wider text-brand-red uppercase">
                {title}
              </p>
              <audio src={url} controls preload="metadata" className="w-full" />
              {seg.attrs["data-caption"] && (
                <p className="mt-2 text-xs text-muted">{seg.attrs["data-caption"]}</p>
              )}
            </div>
          );
        }

        if (b === "callout" || b === "key-takeaways") {
          const title =
            seg.attrs["data-title"] || (b === "key-takeaways" ? "Key Takeaways" : "Note");
          const variant = seg.attrs["data-variant"] || "info";
          return (
            <aside
              key={`callout-${idx}`}
              className={cn(
                "my-6 rounded-2xl border p-5",
                variant === "warning"
                  ? "border-brand-yellow/60 bg-brand-yellow/10"
                  : variant === "alert"
                    ? "border-brand-red/40 bg-brand-red/10"
                    : "border-brand-blue/30 bg-brand-blue/5"
              )}
            >
              <p className="font-heading text-base font-bold text-text">{title}</p>
              <div
                className="mt-2 space-y-2 text-sm leading-relaxed text-text"
                dangerouslySetInnerHTML={{ __html: seg.innerHtml }}
              />
            </aside>
          );
        }

        if (b === "pull-quote") {
          const quoteText = seg.attrs["data-title"] || "";
          const credit = seg.attrs["data-credit"] || "";
          return (
            <blockquote
              key={`pq-${idx}`}
              className="my-7 rounded-r-2xl border-l-4 border-brand-red bg-surface px-6 py-5 shadow-card"
            >
              <p className="font-heading text-xl leading-snug font-bold text-text italic">
                &ldquo;{quoteText}&rdquo;
              </p>
              {credit && (
                <footer className="mt-2 text-xs font-semibold text-muted">— {credit}</footer>
              )}
            </blockquote>
          );
        }

        if (b === "related-article") {
          if (seg.attrs["data-hidden"] === "1") return null;
          const slug = seg.attrs["data-slug"] || "";
          const url = seg.attrs["data-url"] || (slug ? `/article/${slug}` : "");
          if (!url) return null;
          const title =
            (locale === "hi" && seg.attrs["data-title-hi"]) ||
            seg.attrs["data-title"] ||
            "Related Story";
          const category = seg.attrs["data-category"] || "";
          const imgSrc = seg.attrs["data-image"] || "";
          return (
            <Link
              key={`rel-${idx}`}
              href={url}
              className="my-6 flex items-center gap-4 overflow-hidden rounded-2xl border border-border bg-surface p-3.5 no-underline shadow-card transition hover:border-brand-blue"
            >
              {imgSrc && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={imgSrc}
                  alt={title}
                  width={112}
                  height={76}
                  loading="lazy"
                  className="h-20 w-28 shrink-0 rounded-xl object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <span className="text-[11px] font-bold tracking-wider text-brand-red uppercase">
                  {category || (locale === "hi" ? "संबंधित खबर" : "Related Story")}
                </span>
                <p className="mt-0.5 line-clamp-2 font-heading text-base font-bold text-text">
                  {title}
                </p>
              </div>
            </Link>
          );
        }

        if (b === "read-also") {
          if (seg.attrs["data-hidden"] === "1") return null;
          const slug = seg.attrs["data-slug"] || "";
          const rawUrl = seg.attrs["data-url"] || (slug ? `/article/${slug}` : "");
          if (!rawUrl || rawUrl === "#") return null;

          const isHi = locale === "hi";
          const label = seg.attrs["data-custom-label"]?.trim() || (isHi ? "यह भी पढ़ें" : "ALSO READ");
          const title =
            seg.attrs["data-custom-title"]?.trim() ||
            (isHi && seg.attrs["data-title-hi"]?.trim()
              ? seg.attrs["data-title-hi"].trim()
              : seg.attrs["data-title"]?.trim()) ||
            "";
          if (!title) return null;

          return (
            <aside
              key={`ra-${idx}`}
              aria-label={label}
              className="my-6 rounded-r-xl border border-l-[3px] border-border border-l-brand-red bg-surface px-4 py-3.5 transition-colors hover:border-border-strong sm:px-5"
            >
              <Link
                href={rawUrl}
                className="group flex items-center justify-between gap-4 no-underline"
              >
                <div className="min-w-0">
                  <span className="block text-[10px] font-extrabold tracking-[0.14em] text-brand-red uppercase sm:text-[11px]">
                    {label}
                  </span>
                  <span
                    className={cn(
                      "mt-1 block font-heading text-[16px] leading-snug font-bold text-text transition-colors group-hover:text-brand-red sm:text-[17px]",
                      isHi && "leading-[1.48]"
                    )}
                  >
                    {title}
                  </span>
                </div>
                <ArrowRight
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-brand-red transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none"
                />
              </Link>
            </aside>
          );
        }

        if (b === "stat") {
          const stat = seg.attrs["data-stat"] || "";
          const label = seg.attrs["data-label"] || "";
          const caption = seg.attrs["data-caption"] || "";
          return (
            <div
              key={`stat-${idx}`}
              className="my-6 rounded-2xl border border-brand-blue/25 bg-brand-blue/5 p-6 text-center"
            >
              <p className="font-display text-4xl font-bold text-brand-red sm:text-5xl">{stat}</p>
              {label && <p className="mt-1 font-heading text-base font-bold text-text">{label}</p>}
              {caption && <p className="mt-1 text-xs text-muted">{caption}</p>}
            </div>
          );
        }

        if (b === "faq" || b === "timeline") {
          let rows: Array<{ title: string; body: string }> = [];
          try {
            const parsed = JSON.parse(seg.attrs["data-rows"] || "[]");
            if (Array.isArray(parsed)) rows = parsed;
          } catch {
            rows = [];
          }
          if (b === "faq") {
            return (
              <div key={`faq-${idx}`} className="my-6 space-y-2.5">
                {seg.attrs["data-title"] && (
                  <h3 className="font-heading text-lg font-bold text-text">
                    {seg.attrs["data-title"]}
                  </h3>
                )}
                {rows.map((r, rIdx) => (
                  <details key={rIdx} className="rounded-xl border border-border bg-surface p-4">
                    <summary className="cursor-pointer font-heading text-sm font-bold text-text">
                      {r.title}
                    </summary>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{r.body}</p>
                  </details>
                ))}
              </div>
            );
          }

          return (
            <div key={`tl-${idx}`} className="my-6 space-y-4 border-l-2 border-brand-blue/40 pl-5">
              {seg.attrs["data-title"] && (
                <h3 className="font-heading text-lg font-bold text-text">
                  {seg.attrs["data-title"]}
                </h3>
              )}
              {rows.map((r, rIdx) => (
                <div key={rIdx} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 -left-[25px] h-2.5 w-2.5 rounded-full bg-brand-red"
                  />
                  <p className="font-heading text-sm font-bold text-text">{r.title}</p>
                  <p className="mt-0.5 text-sm text-muted">{r.body}</p>
                </div>
              ))}
            </div>
          );
        }

        if (b === "footnote") {
          const noteId = seg.attrs["data-id"] || "1";
          const noteText = seg.attrs["data-title"] || "";
          return (
            <div
              key={`fn-${idx}`}
              className="my-4 border-t border-border pt-2.5 text-xs leading-relaxed text-muted"
            >
              <span className="mr-1.5 font-bold text-brand-red">[{noteId}]</span>
              <span>{noteText}</span>
            </div>
          );
        }

        if (b === "newsletter-cta") {
          const title = seg.attrs["data-title"] || "Get Khabar By GenZ Daily";
          const subtitle =
            seg.attrs["data-subtitle"] || "Sharp, zero-fluff journalism straight to your inbox.";
          const ctaText = seg.attrs["data-cta-text"] || "Subscribe Free";
          const ctaHref = seg.attrs["data-cta-href"] || "/contact";
          return (
            <div
              key={`nl-${idx}`}
              className="my-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-brand-navy bg-[linear-gradient(135deg,var(--brand-navy)_0%,var(--brand-blue)_100%)] p-5 text-on-brand shadow-card"
            >
              <div className="min-w-0 flex-1">
                <p className="font-heading text-lg font-bold text-on-brand">{title}</p>
                <p className="mt-0.5 text-xs text-on-brand/90">{subtitle}</p>
              </div>
              <Link
                href={ctaHref}
                className="rounded-pill bg-pill-red-bg px-5 py-2 text-xs font-bold text-pill-red-text no-underline hover:opacity-90"
              >
                {ctaText}
              </Link>
            </div>
          );
        }

        return <div key={`gen-${idx}`} dangerouslySetInnerHTML={{ __html: seg.innerHtml }} />;
      })}
    </div>
  );
}
