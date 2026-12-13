"use client";

import { useEffect, useState } from "react";
import { Bookmark, Check, Copy, Heart, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";

const SAVED_STORAGE_KEY = "kbg-saved-articles";
const VIEW_DWELL_MS = 3000;
const sentViewSlugs = new Set<string>();

export function ArticleReadingProgressBar() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setProgress(0);
        return;
      }
      const next = Math.min(1, Math.max(0, window.scrollY / docHeight));
      setProgress(next);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[55] h-[3px] bg-transparent"
    >
      <div
        className="h-full w-full origin-left bg-brand-red transition-transform duration-100 ease-out motion-reduce:hidden"
        style={{ transform: `scaleX(${progress})` }}
      />
    </div>
  );
}

interface ArticleEngagementProps {
  slug: string;
  title: string;
  initialLikes?: number;
  initialShares?: number;
  trackView?: boolean;
}

export function ArticleEngagementControls({
  slug,
  title,
  initialLikes = 0,
  initialShares = 0,
  trackView = true,
}: ArticleEngagementProps) {
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(initialLikes);
  const [shareCount, setShareCount] = useState(initialShares);
  const [likePending, setLikePending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  // Restore saved state + fetch live like state + log unique view once
  useEffect(() => {
    let active = true;
    const isPreviewUrl =
      typeof window !== "undefined" &&
      (new URLSearchParams(window.location.search).has("preview") ||
        window.location.pathname.startsWith("/admin/preview"));
    const isPreviewContext = !trackView || isPreviewUrl;

    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem(SAVED_STORAGE_KEY);
        const list = raw ? (JSON.parse(raw) as string[]) : [];
        if (active && list.includes(slug)) setSaved(true);
      } catch {
        // Ignore storage restrictions
      }
    }, 0);

    if (!isPreviewContext) {
      fetch(`/api/articles/${encodeURIComponent(slug)}/like`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { liked?: boolean; likes?: number } | null) => {
          if (!active || !d) return;
          if (typeof d.liked === "boolean") setLiked(d.liked);
          if (typeof d.likes === "number") setLikeCount(d.likes);
        })
        .catch(() => {});
    }

    let viewTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleVisibleViewBeacon = () => {
      if (
        isPreviewContext ||
        sentViewSlugs.has(slug) ||
        document.visibilityState !== "visible" ||
        viewTimer
      ) {
        return;
      }
      viewTimer = setTimeout(() => {
        if (!active || sentViewSlugs.has(slug) || document.visibilityState !== "visible") return;
        sentViewSlugs.add(slug);
        fetch(`/api/articles/${encodeURIComponent(slug)}/view`, {
          method: "POST",
          keepalive: true,
        }).catch(() => {});
      }, VIEW_DWELL_MS);
    };

    scheduleVisibleViewBeacon();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        scheduleVisibleViewBeacon();
      } else if (viewTimer) {
        clearTimeout(viewTimer);
        viewTimer = null;
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      active = false;
      clearTimeout(timer);
      if (viewTimer) clearTimeout(viewTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [slug, trackView]);

  async function toggleLike() {
    if (likePending || !trackView) return;
    setLikePending(true);
    const nextLiked = !liked;
    const prevLiked = liked;
    const prevCount = likeCount;

    setLiked(nextLiked);
    setLikeCount((c) => Math.max(0, c + (nextLiked ? 1 : -1)));

    try {
      const res = await fetch(`/api/articles/${encodeURIComponent(slug)}/like`, {
        method: nextLiked ? "POST" : "DELETE",
      });
      if (res.ok) {
        const data = (await res.json()) as { liked?: boolean; likes?: number };
        if (typeof data.liked === "boolean") setLiked(data.liked);
        if (typeof data.likes === "number") setLikeCount(data.likes);
      } else {
        setLiked(prevLiked);
        setLikeCount(prevCount);
      }
    } catch {
      setLiked(prevLiked);
      setLikeCount(prevCount);
    } finally {
      setLikePending(false);
    }
  }

  function toggleSaved() {
    const next = !saved;
    setSaved(next);
    try {
      const raw = localStorage.getItem(SAVED_STORAGE_KEY);
      const current = new Set(raw ? (JSON.parse(raw) as string[]) : []);
      if (next) current.add(slug);
      else current.delete(slug);
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(Array.from(current)));
      window.dispatchEvent(new Event("kbg-saved-change"));
    } catch {
      // Ignore storage failures
    }
  }

  async function recordShare() {
    setShareCount((c) => c + 1);
    if (!trackView) return;
    try {
      const res = await fetch(`/api/articles/${encodeURIComponent(slug)}/share`, {
        method: "POST",
      });
      if (res.ok) {
        const d = (await res.json()) as { shares?: number };
        if (typeof d.shares === "number") setShareCount(d.shares);
      }
    } catch {
      // Non-fatal
    }
  }

  async function handleCopy() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      void recordShare();
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback
    }
  }

  function handleShareChannel(network: "whatsapp" | "x" | "linkedin") {
    if (typeof window === "undefined") return;
    const shareUrl = encodeURIComponent(window.location.href);
    const encodedTitle = encodeURIComponent(title);
    const targets: Record<typeof network, string> = {
      whatsapp: `https://wa.me/?text=${encodedTitle}%20${shareUrl}`,
      x: `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${shareUrl}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}`,
    };
    void recordShare();
    window.open(targets[network], "_blank", "noopener,noreferrer");
  }

  return (
    <>
      {/* Desktop Sticky Vertical Engage Rail */}
      <aside
        aria-label="Article engagement tools"
        className="hidden xl:sticky xl:top-44 xl:flex xl:flex-col xl:items-center xl:gap-3 xl:self-start"
      >
        <button
          type="button"
          onClick={() => void toggleLike()}
          aria-pressed={liked}
          aria-label={liked ? "Unlike article" : "Like article"}
          data-testid="article-like-btn"
          className={cn(
            "flex h-11 w-11 flex-col items-center justify-center rounded-2xl border transition-colors",
            liked
              ? "border-brand-red bg-brand-red/10 text-brand-red"
              : "border-border bg-surface text-muted hover:border-brand-red/50 hover:text-brand-red"
          )}
        >
          <Heart className={cn("h-4 w-4", liked && "fill-current")} />
        </button>
        <span className="text-[11px] font-bold text-muted" data-testid="article-like-count">
          {likeCount}
        </span>

        <button
          type="button"
          onClick={toggleSaved}
          aria-pressed={saved}
          aria-label={saved ? "Remove bookmark" : "Bookmark article"}
          className={cn(
            "flex h-11 w-11 items-center justify-center rounded-2xl border transition-colors",
            saved
              ? "border-brand-blue bg-brand-blue/10 text-brand-blue"
              : "border-border bg-surface text-muted hover:border-brand-blue/50 hover:text-brand-blue"
          )}
        >
          <Bookmark className={cn("h-4 w-4", saved && "fill-current")} />
        </button>

        <div className="my-1 h-px w-6 bg-border" />

        <button
          type="button"
          onClick={() => handleShareChannel("whatsapp")}
          title="Share on WhatsApp"
          aria-label="Share on WhatsApp"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-xs font-bold text-muted hover:border-brand-blue hover:text-brand-blue"
        >
          WA
        </button>

        <button
          type="button"
          onClick={() => handleShareChannel("x")}
          title="Share on X"
          aria-label="Share on X"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-xs font-bold text-muted hover:border-brand-blue hover:text-brand-blue"
        >
          X
        </button>

        <button
          type="button"
          onClick={() => void handleCopy()}
          title="Copy article link"
          aria-label="Copy article link"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-muted hover:border-brand-blue hover:text-brand-blue"
        >
          {copied ? <Check className="h-4 w-4 text-brand-blue" /> : <Copy className="h-4 w-4" />}
        </button>
        {shareCount > 0 && (
          <span className="text-[10px] font-semibold text-muted">{shareCount}</span>
        )}
      </aside>

      {/* Inline Tablet & Mobile Compact Engage Bar */}
      <div className="my-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface px-4 py-2.5 xl:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void toggleLike()}
            aria-pressed={liked}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-pill border px-3.5 py-1.5 text-xs font-bold transition-colors",
              liked
                ? "border-brand-red bg-brand-red/10 text-brand-red"
                : "border-border bg-bg text-text hover:border-brand-red/50"
            )}
          >
            <Heart className={cn("h-3.5 w-3.5", liked && "fill-current")} />
            <span>{likeCount}</span>
          </button>

          <button
            type="button"
            onClick={toggleSaved}
            aria-pressed={saved}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-pill border px-3 py-1.5 text-xs font-semibold transition-colors",
              saved
                ? "border-brand-blue bg-brand-blue/10 text-brand-blue"
                : "border-border bg-bg text-muted hover:text-text"
            )}
          >
            <Bookmark className={cn("h-3.5 w-3.5", saved && "fill-current")} />
            <span>{saved ? "Saved" : "Save"}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleShareChannel("whatsapp")}
            className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs font-bold text-text hover:border-brand-blue"
          >
            WhatsApp
          </button>
          <button
            type="button"
            onClick={() => handleShareChannel("x")}
            className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs font-bold text-text hover:border-brand-blue"
          >
            X
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs font-semibold text-text hover:border-brand-blue"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-brand-blue" />
            ) : (
              <Share2 className="h-3.5 w-3.5" />
            )}
            <span>{copied ? "Copied" : "Share"}</span>
          </button>
        </div>
      </div>
    </>
  );
}
