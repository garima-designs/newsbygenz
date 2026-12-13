"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, Check, Copy, Heart, Mail, Share2, X as CloseIcon } from "lucide-react";
import { useLocale, useMessages } from "@/i18n/context";
import { formatMessage } from "@/i18n/messages";
import { readSavedArticleIds, toggleSavedArticleId } from "@/lib/savedArticles";
import { SITE_CONFIG } from "@/lib/site.config";
import { cn } from "@/lib/utils";

const VIEW_DWELL_MS = 3000;
const sentViewSlugs = new Set<string>();

interface ArticleReadingProgressBarProps {
  readTimeMinutes?: number;
}

export function ArticleReadingProgressBar({
  readTimeMinutes = 4,
}: ArticleReadingProgressBarProps) {
  const messages = useMessages();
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

  const remainingMinutes = Math.max(1, Math.ceil((1 - progress) * Math.max(1, readTimeMinutes)));
  const showHint = progress > 0.04 && progress < 0.96;

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-[var(--header-mobile-row-height)] z-[45] h-[2px] bg-transparent md:top-[var(--header-row-height)]"
      >
        <div
          className="h-full w-full origin-left bg-brand-red transition-transform duration-100 ease-out motion-reduce:hidden"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>

      {showHint && (
        <div
          aria-live="off"
          className="pointer-events-none fixed right-4 bottom-20 z-30 rounded-pill border border-border bg-surface-glass-strong px-3 py-1 text-[11px] font-bold text-muted shadow-card backdrop-blur-glass xl:right-6 xl:bottom-6"
        >
          {formatMessage(messages.article.minLeft, { minutes: remainingMinutes })}
        </div>
      )}
    </>
  );
}

interface ArticleEngagementProps {
  articleId: string;
  slug: string;
  title: string;
  initialLikes?: number;
  initialShares?: number;
  trackView?: boolean;
}

type ShareNetwork =
  | "whatsapp"
  | "facebook"
  | "x"
  | "telegram"
  | "linkedin"
  | "reddit"
  | "email";

export function ArticleEngagementControls({
  articleId,
  slug,
  title,
  initialLikes = 0,
  initialShares = 0,
  trackView = true,
}: ArticleEngagementProps) {
  const { locale } = useLocale();
  const messages = useMessages();
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(initialLikes);
  const [shareCount, setShareCount] = useState(initialShares);
  const [likePending, setLikePending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [toastText, setToastText] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shareMenuRef = useRef<HTMLDivElement>(null);

  function showToast(msg: string) {
    setToastText(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastText(null);
    }, 2200);
  }

  useEffect(() => {
    let active = true;
    const isPreviewUrl =
      typeof window !== "undefined" &&
      (new URLSearchParams(window.location.search).has("preview") ||
        window.location.pathname.startsWith("/admin/preview"));
    const isPreviewContext = !trackView || isPreviewUrl;

    const timer = setTimeout(() => {
      if (!active) return;
      const savedIds = readSavedArticleIds();
      setSaved(savedIds.includes(articleId) || savedIds.includes(slug));
      setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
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
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [articleId, slug, trackView]);

  useEffect(() => {
    if (!shareOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setShareOpen(false);
    }
    function onPointerDown(e: MouseEvent) {
      if (shareMenuRef.current && !shareMenuRef.current.contains(e.target as Node)) {
        setShareOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [shareOpen]);

  function getCanonicalArticleUrl(): string {
    const base =
      typeof window !== "undefined" && window.location.origin
        ? window.location.origin
        : SITE_CONFIG.url;
    const cleanBase = base.replace(/\/$/, "");
    return locale === "hi" ? `${cleanBase}/article/${slug}?lang=hi` : `${cleanBase}/article/${slug}`;
  }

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

  function handleBookmarkToggle() {
    const targetId = articleId || slug;
    const res = toggleSavedArticleId(targetId);
    setSaved(res.saved);
    showToast(res.saved ? messages.article.savedToast : messages.article.removedToast);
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
    const canonicalUrl = getCanonicalArticleUrl();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(canonicalUrl);
      }
      setCopied(true);
      void recordShare();
      showToast(messages.article.copiedToast);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast(messages.article.copiedToast);
    }
  }

  function handleShareChannel(network: ShareNetwork) {
    if (typeof window === "undefined") return;
    const rawUrl = getCanonicalArticleUrl();
    const shareUrl = encodeURIComponent(rawUrl);
    const encodedTitle = encodeURIComponent(title);
    const targets: Record<ShareNetwork, string> = {
      whatsapp: `https://wa.me/?text=${encodedTitle}%20${shareUrl}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`,
      x: `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${shareUrl}`,
      telegram: `https://t.me/share/url?url=${shareUrl}&text=${encodedTitle}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}`,
      reddit: `https://www.reddit.com/submit?url=${shareUrl}&title=${encodedTitle}`,
      email: `mailto:?subject=${encodedTitle}&body=${encodedTitle}%0A%0A${shareUrl}`,
    };
    void recordShare();
    setShareOpen(false);
    window.open(targets[network], "_blank", "noopener,noreferrer");
  }

  async function handleNativeShare() {
    if (!canNativeShare || typeof navigator === "undefined" || !navigator.share) return;
    try {
      await navigator.share({
        title,
        url: getCanonicalArticleUrl(),
      });
      void recordShare();
      setShareOpen(false);
    } catch {
      // User dismissed native share sheet
    }
  }

  const shareChannels: Array<{
    key: ShareNetwork;
    label: string;
    short: string;
  }> = [
    { key: "whatsapp", label: messages.article.whatsapp, short: "WA" },
    { key: "facebook", label: messages.article.facebook, short: "FB" },
    { key: "x", label: messages.article.xTwitter, short: "X" },
    { key: "telegram", label: messages.article.telegram, short: "TG" },
    { key: "linkedin", label: messages.article.linkedin, short: "IN" },
    { key: "reddit", label: messages.article.reddit, short: "RD" },
    { key: "email", label: messages.article.email, short: "EM" },
  ];

  const sharePopoverContent = (
    <div
      role="dialog"
      aria-label={messages.article.shareMenuAria}
      className="z-50 w-64 rounded-2xl border border-border bg-surface-glass-strong p-3 shadow-glass backdrop-blur-glass"
    >
      <div className="mb-2 flex items-center justify-between border-b border-border pb-2">
        <span className="font-heading text-xs font-bold text-text">
          {messages.article.shareMenuAria}
        </span>
        <button
          type="button"
          onClick={() => setShareOpen(false)}
          aria-label={messages.header.menuCloseAria}
          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-surface-muted hover:text-text"
        >
          <CloseIcon className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {shareChannels.map((ch) => (
          <button
            key={ch.key}
            type="button"
            onClick={() => handleShareChannel(ch.key)}
            title={ch.label}
            aria-label={ch.label}
            className="flex min-h-9 items-center gap-2 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-left text-xs font-semibold text-text transition-colors hover:border-brand-blue hover:text-brand-blue"
          >
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-bg text-[10px] font-bold text-muted">
              {ch.short}
            </span>
            <span className="truncate">{ch.label}</span>
          </button>
        ))}

        <button
          type="button"
          onClick={() => void handleCopy()}
          title={messages.article.copyLink}
          aria-label={messages.article.copyLink}
          className="flex min-h-9 items-center gap-2 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-left text-xs font-semibold text-text transition-colors hover:border-brand-blue hover:text-brand-blue"
        >
          {copied ? (
            <Check className="h-4 w-4 shrink-0 text-brand-blue" />
          ) : (
            <Copy className="h-4 w-4 shrink-0 text-muted" />
          )}
          <span className="truncate">
            {copied ? messages.article.copiedToast : messages.article.copyLink}
          </span>
        </button>

        {canNativeShare && (
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            title={messages.article.moreShare}
            aria-label={messages.article.moreShare}
            className="col-span-2 flex min-h-9 items-center justify-center gap-2 rounded-xl bg-brand-blue/12 px-3 py-1.5 text-xs font-bold text-brand-blue transition-colors hover:bg-brand-blue/20"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>{messages.article.moreShare}</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div ref={shareMenuRef}>
      {/* Toast Notification */}
      {toastText && (
        <div
          role="status"
          aria-live="polite"
          data-testid="article-action-toast"
          className="fixed bottom-20 left-1/2 z-[60] -translate-x-1/2 rounded-pill border border-border bg-brand-navy px-4 py-2 text-xs font-bold text-on-brand shadow-glass xl:bottom-8"
        >
          {toastText}
        </div>
      )}

      {/* Desktop Sticky Vertical Engage Rail */}
      <aside
        aria-label={messages.article.shareMenuAria}
        className="relative hidden xl:sticky xl:top-44 xl:flex xl:flex-col xl:items-center xl:gap-3 xl:self-start"
      >
        <button
          type="button"
          onClick={() => void toggleLike()}
          aria-pressed={liked}
          title={liked ? messages.article.unlikeArticle : messages.article.likeArticle}
          aria-label={liked ? messages.article.unlikeArticle : messages.article.likeArticle}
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
          onClick={handleBookmarkToggle}
          aria-pressed={saved}
          title={saved ? messages.article.removeBookmark : messages.article.saveArticle}
          aria-label={saved ? messages.article.removeBookmark : messages.article.saveArticle}
          data-testid="article-bookmark-btn"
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

        <div className="relative">
          <button
            type="button"
            onClick={() => setShareOpen((prev) => !prev)}
            aria-expanded={shareOpen}
            title={messages.article.shareMenuAria}
            aria-label={messages.article.shareMenuAria}
            data-testid="article-share-trigger"
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-surface text-muted transition-colors hover:border-brand-blue hover:text-brand-blue"
          >
            <Share2 className="h-4 w-4" />
          </button>
          {shareOpen && (
            <div className="absolute top-0 left-14 z-50">{sharePopoverContent}</div>
          )}
        </div>

        <button
          type="button"
          onClick={() => handleShareChannel("whatsapp")}
          title={messages.article.whatsapp}
          aria-label={messages.article.whatsapp}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-xs font-bold text-muted hover:border-brand-blue hover:text-brand-blue"
        >
          WA
        </button>

        <button
          type="button"
          onClick={() => handleShareChannel("email")}
          title={messages.article.email}
          aria-label={messages.article.email}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-muted hover:border-brand-blue hover:text-brand-blue"
        >
          <Mail className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => void handleCopy()}
          title={messages.article.copyLink}
          aria-label={messages.article.copyLink}
          data-testid="article-copy-btn"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-muted hover:border-brand-blue hover:text-brand-blue"
        >
          {copied ? <Check className="h-4 w-4 text-brand-blue" /> : <Copy className="h-4 w-4" />}
        </button>

        {shareCount > 0 && (
          <span className="text-[10px] font-semibold text-muted" data-testid="article-share-count">
            {shareCount}
          </span>
        )}
      </aside>

      {/* Mobile / Tablet Fixed Bottom Action Bar */}
      <div className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md xl:hidden">
        {shareOpen && <div className="mb-2 flex justify-end">{sharePopoverContent}</div>}

        <div className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-surface-glass-strong px-3 py-2 shadow-glass backdrop-blur-glass">
          <button
            type="button"
            onClick={() => void toggleLike()}
            aria-pressed={liked}
            title={liked ? messages.article.unlikeArticle : messages.article.likeArticle}
            aria-label={liked ? messages.article.unlikeArticle : messages.article.likeArticle}
            className={cn(
              "inline-flex min-h-10 items-center gap-1.5 rounded-pill border px-3.5 py-1.5 text-xs font-bold transition-colors",
              liked
                ? "border-brand-red bg-brand-red/10 text-brand-red"
                : "border-border bg-bg text-text hover:border-brand-red/50"
            )}
          >
            <Heart className={cn("h-4 w-4", liked && "fill-current")} />
            <span>{likeCount}</span>
          </button>

          <button
            type="button"
            onClick={handleBookmarkToggle}
            aria-pressed={saved}
            title={saved ? messages.article.removeBookmark : messages.article.saveArticle}
            aria-label={saved ? messages.article.removeBookmark : messages.article.saveArticle}
            className={cn(
              "inline-flex min-h-10 items-center gap-1.5 rounded-pill border px-3.5 py-1.5 text-xs font-semibold transition-colors",
              saved
                ? "border-brand-blue bg-brand-blue/10 text-brand-blue"
                : "border-border bg-bg text-text hover:border-brand-blue/50"
            )}
          >
            <Bookmark className={cn("h-4 w-4", saved && "fill-current")} />
            <span>
              {saved ? messages.article.savedToast.split(" ")[0] : messages.article.saveArticle}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShareOpen((prev) => !prev)}
            aria-expanded={shareOpen}
            title={messages.article.shareMenuAria}
            aria-label={messages.article.shareMenuAria}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-pill bg-brand-blue px-4 py-1.5 text-xs font-bold text-on-brand transition-opacity hover:opacity-95"
          >
            <Share2 className="h-4 w-4" />
            <span>{messages.article.share}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
