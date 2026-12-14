"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Edit3, Film, Plus, Trash2, Upload, Video as VideoIcon, X } from "lucide-react";
import { SafeImage } from "@/components/ui/SafeImage";
import { slugify } from "@/lib/editorial";
import { cn } from "@/lib/utils";
import { buildYouTubeThumbnailUrl, extractYouTubeVideoId } from "@/lib/youtube";
import type { ShowGradientToken } from "@/types";
import { useAdminFeedback } from "../components/AdminToast";
import { uploadImageFileWithProgress } from "../editor/uploadMedia";

interface ShowRow {
  id: string;
  slug: string;
  title: string;
  titleHi: string;
  coverImage: string;
  gradient: ShowGradientToken;
  order: number;
  link?: string;
  published: boolean;
  showOnHomepage: boolean;
  isSample?: boolean;
}

interface VideoRow {
  id: string;
  slug: string;
  title: string;
  titleHi: string;
  tag: string;
  tagHi: string;
  thumbnail: string;
  youtubeUrl: string;
  durationLabel: string;
  order: number;
  published: boolean;
  showOnHomepage: boolean;
  isSample?: boolean;
}

const GRADIENT_OPTIONS: ShowGradientToken[] = [
  "show-gradient-purple",
  "show-gradient-crimson",
  "show-gradient-amber",
  "show-gradient-sunset",
  "show-gradient-violet",
];

export function ShowsManagerClient({
  initialShows,
  initialVideos,
}: {
  initialShows: ShowRow[];
  initialVideos: VideoRow[];
}) {
  const router = useRouter();
  const { notify, confirmAction } = useAdminFeedback();
  const [tab, setTab] = useState<"shows" | "videos">("shows");
  const [shows, setShows] = useState<ShowRow[]>(initialShows);
  const [videos, setVideos] = useState<VideoRow[]>(initialVideos);

  const [showModal, setShowModal] = useState(false);
  const [editingShow, setEditingShow] = useState<ShowRow | null>(null);
  const [sTitle, setSTitle] = useState("");
  const [sTitleHi, setSTitleHi] = useState("");
  const [sSlug, setSSlug] = useState("");
  const [sCover, setSCover] = useState("");
  const [sLink, setSLink] = useState("");
  const [sGradient, setSGradient] = useState<ShowGradientToken>("show-gradient-purple");
  const [sOrder, setSOrder] = useState(0);
  const [sPublished, setSPublished] = useState(true);
  const [sShowOnHomepage, setSShowOnHomepage] = useState(true);

  const [videoModal, setVideoModal] = useState(false);
  const [editingVideo, setEditingVideo] = useState<VideoRow | null>(null);
  const [vTitle, setVTitle] = useState("");
  const [vTitleHi, setVTitleHi] = useState("");
  const [vSlug, setVSlug] = useState("");
  const [vTag, setVTag] = useState("Originals");
  const [vTagHi, setVTagHi] = useState("");
  const [vThumb, setVThumb] = useState("");
  const [vYoutube, setVYoutube] = useState("");
  const [vDuration, setVDuration] = useState("");
  const [vOrder, setVOrder] = useState(0);
  const [vPublished, setVPublished] = useState(true);
  const [vShowOnHomepage, setVShowOnHomepage] = useState(true);

  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState<"show" | "video" | null>(null);

  async function handleAssetUpload(target: "show" | "video", e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingImage(target);
    try {
      const asset = await uploadImageFileWithProgress(
        file,
        target === "show" ? sTitle || "Show cover" : vTitle || "Original video thumbnail",
        undefined,
        { kind: "cover" }
      );
      if (target === "show") {
        setSCover(asset.url);
      } else {
        setVThumb(asset.url);
      }
      notify("Image uploaded and attached cleanly.", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Image upload failed.", "error");
    } finally {
      setUploadingImage(null);
    }
  }

  async function reloadShows() {
    const res = await fetch("/api/admin/shows");
    if (res.ok) {
      const data = (await res.json()) as { items: ShowRow[] };
      setShows(data.items);
    }
  }

  async function reloadVideos() {
    const res = await fetch("/api/admin/videos");
    if (res.ok) {
      const data = (await res.json()) as { items: VideoRow[] };
      setVideos(data.items);
    }
  }

  function openNewShow() {
    setEditingShow(null);
    setSTitle("");
    setSTitleHi("");
    setSSlug("");
    setSCover("");
    setSLink("");
    setSGradient("show-gradient-purple");
    setSOrder(shows.length + 1);
    setSPublished(true);
    setSShowOnHomepage(true);
    setShowModal(true);
  }

  function openEditShow(row: ShowRow) {
    setEditingShow(row);
    setSTitle(row.title);
    setSTitleHi(row.titleHi);
    setSSlug(row.slug);
    setSCover(row.coverImage);
    setSLink(row.link || "");
    setSGradient(row.gradient);
    setSOrder(row.order);
    setSPublished(row.published !== false);
    setSShowOnHomepage(row.showOnHomepage !== false);
    setShowModal(true);
  }

  async function saveShow(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingShow ? `/api/admin/shows/${editingShow.id}` : "/api/admin/shows";
      const method = editingShow ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: sTitle,
          titleHi: sTitleHi,
          slug: sSlug || slugify(sTitle),
          coverImage: sCover,
          link: sLink,
          gradient: sGradient,
          order: sOrder,
          published: sPublished,
          showOnHomepage: sShowOnHomepage,
        }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        notify(j.error || "Failed to save show.", "error");
        return;
      }
      notify(editingShow ? "Show updated." : "Show created.", "success");
      setShowModal(false);
      await reloadShows();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function deleteShow(row: ShowRow) {
    const ok = await confirmAction({
      title: `Delete "${row.title}"?`,
      message: "This removes the show card from the homepage Shows showcase.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/shows/${row.id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Show deleted.", "success");
      await reloadShows();
      router.refresh();
    } else {
      notify("Failed to delete show.", "error");
    }
  }

  async function handleDeleteAllTestContent() {
    if (
      !window.confirm(
        "Delete all test Shows and Originals Videos? Real editorial content and articles will not be affected."
      )
    ) {
      return;
    }
    const res = await fetch("/api/admin/sample-content", { method: "DELETE" });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        deletedShows?: number;
        deletedVideos?: number;
      };
      notify(
        `Deleted ${data.deletedShows ?? 0} test show(s) and ${data.deletedVideos ?? 0} test video(s).`,
        "success"
      );
      await Promise.all([reloadShows(), reloadVideos()]);
      router.refresh();
    } else {
      notify("Failed to delete test content.", "error");
    }
  }

  function openNewVideo() {
    setEditingVideo(null);
    setVTitle("");
    setVTitleHi("");
    setVSlug("");
    setVTag("Explainer");
    setVTagHi("");
    setVThumb("");
    setVYoutube("");
    setVDuration("");
    setVOrder(videos.length + 1);
    setVPublished(true);
    setVShowOnHomepage(true);
    setVideoModal(true);
  }

  function openEditVideo(row: VideoRow) {
    setEditingVideo(row);
    setVTitle(row.title);
    setVTitleHi(row.titleHi);
    setVSlug(row.slug);
    setVTag(row.tag);
    setVTagHi(row.tagHi);
    setVThumb(row.thumbnail);
    setVYoutube(row.youtubeUrl);
    setVDuration(row.durationLabel);
    setVOrder(row.order);
    setVPublished(row.published !== false);
    setVShowOnHomepage(row.showOnHomepage !== false);
    setVideoModal(true);
  }

  async function saveVideo(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingVideo ? `/api/admin/videos/${editingVideo.id}` : "/api/admin/videos";
      const method = editingVideo ? "PATCH" : "POST";
      const derivedThumbId = extractYouTubeVideoId(vYoutube);
      const effectiveThumb =
        vThumb.trim() || (derivedThumbId ? buildYouTubeThumbnailUrl(derivedThumbId) : "");
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: vTitle,
          titleHi: vTitleHi,
          slug: vSlug || slugify(vTitle),
          tag: vTag,
          tagHi: vTagHi,
          thumbnail: effectiveThumb,
          youtubeUrl: vYoutube,
          durationLabel: vDuration,
          order: vOrder,
          published: vPublished,
          showOnHomepage: vShowOnHomepage,
        }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        notify(j.error || "Failed to save video.", "error");
        return;
      }
      notify(editingVideo ? "Original video updated." : "Original video added.", "success");
      setVideoModal(false);
      await reloadVideos();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function deleteVideo(row: VideoRow) {
    const ok = await confirmAction({
      title: `Delete "${row.title}"?`,
      message: "This removes the video from the Originals section.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/videos/${row.id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Original video deleted.", "success");
      await reloadVideos();
    } else {
      notify("Failed to delete video.", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-muted">Dashboard &gt; Shows &amp; Videos</p>
          <h1 className="font-heading text-2xl font-bold text-text md:text-3xl">
            Shows &amp; Original Videos
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            Manage recurring show cards and YouTube Original explainer videos featured on the
            homepage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {(shows.some((s) => s.isSample) || videos.some((v) => v.isSample)) && (
            <button
              type="button"
              onClick={() => void handleDeleteAllTestContent()}
              className="inline-flex items-center gap-2 rounded-xl border border-brand-red/30 bg-[var(--admin-status-amber-bg)] px-3.5 py-2.5 text-sm font-semibold text-brand-red hover:opacity-90"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete all test content</span>
            </button>
          )}
          <button
            type="button"
            onClick={tab === "shows" ? openNewShow : openNewVideo}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-semibold text-on-brand shadow-card hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            <span>{tab === "shows" ? "Add Show" : "Add Video"}</span>
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-[var(--admin-card)] shadow-card">
        <div className="flex gap-2 border-b border-border p-4">
          <button
            type="button"
            onClick={() => setTab("shows")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold",
              tab === "shows"
                ? "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]"
                : "text-muted hover:text-text"
            )}
          >
            <Film className="h-3.5 w-3.5" />
            <span>Shows ({shows.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("videos")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold",
              tab === "videos"
                ? "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]"
                : "text-muted hover:text-text"
            )}
          >
            <VideoIcon className="h-3.5 w-3.5" />
            <span>Originals Videos ({videos.length})</span>
          </button>
        </div>

        {tab === "shows" ? (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {shows.map((s) => (
              <div
                key={s.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-border bg-[var(--admin-card-subtle)]"
              >
                <div className="relative aspect-[16/10] w-full bg-surface">
                  <SafeImage
                    src={s.coverImage}
                    alt={s.title}
                    fill
                    sizes="320px"
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-heading text-sm font-bold text-text">{s.title}</p>
                      {s.isSample && (
                        <span className="inline-flex rounded-pill bg-[var(--admin-status-amber-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--admin-status-amber-text)] uppercase">
                          Test
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-[11px] text-muted">
                      /{s.slug} • Order #{s.order} •{" "}
                      {s.published === false
                        ? "Draft"
                        : s.showOnHomepage === false
                          ? "Hidden on home"
                          : "Published"}
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-1.5 border-t border-border pt-2">
                    <button
                      type="button"
                      onClick={() => openEditShow(s)}
                      className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card)] hover:text-brand-blue"
                      aria-label={`Edit ${s.title}`}
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteShow(s)}
                      className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-status-red-bg)] hover:text-brand-red"
                      aria-label={`Delete ${s.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((v) => (
              <div
                key={v.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-border bg-[var(--admin-card-subtle)]"
              >
                <div className="relative aspect-video w-full bg-surface">
                  <SafeImage
                    src={v.thumbnail}
                    alt={v.title}
                    fill
                    sizes="320px"
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex rounded-pill bg-[var(--admin-status-blue-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--admin-status-blue-text)] uppercase">
                        {v.tag} {v.durationLabel ? `• ${v.durationLabel}` : ""}
                      </span>
                      <span className="inline-flex rounded-pill bg-[var(--admin-card)] px-2 py-0.5 text-[10px] font-semibold text-muted">
                        #{v.order} •{" "}
                        {v.published === false
                          ? "Draft"
                          : v.showOnHomepage === false
                            ? "Off homepage"
                            : "Live"}
                      </span>
                      {v.isSample && (
                        <span className="inline-flex rounded-pill bg-[var(--admin-status-amber-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--admin-status-amber-text)] uppercase">
                          Test
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 line-clamp-2 font-heading text-sm font-bold text-text">
                      {v.title}
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-1.5 border-t border-border pt-2">
                    <button
                      type="button"
                      onClick={() => openEditVideo(v)}
                      className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card)] hover:text-brand-blue"
                      aria-label={`Edit ${v.title}`}
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteVideo(v)}
                      className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-status-red-bg)] hover:text-brand-red"
                      aria-label={`Delete ${v.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-bg/70 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={saveShow}
            className="w-full max-w-lg space-y-3.5 rounded-2xl border border-border bg-[var(--admin-card)] p-6 shadow-glass"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-text">
                {editingShow ? `Edit ${editingShow.title}` : "Add Show"}
              </h2>
              <button type="button" onClick={() => setShowModal(false)} className="text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Title *</label>
                <input
                  required
                  value={sTitle}
                  onChange={(e) => {
                    setSTitle(e.target.value);
                    if (!editingShow) setSSlug(slugify(e.target.value));
                  }}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Slug *</label>
                <input
                  required
                  value={sSlug}
                  onChange={(e) => setSSlug(e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 font-mono text-xs text-text"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Title (HI)</label>
                <input
                  value={sTitleHi}
                  onChange={(e) => setSTitleHi(e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Gradient Token</label>
                <select
                  value={sGradient}
                  onChange={(e) => setSGradient(e.target.value as ShowGradientToken)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                >
                  {GRADIENT_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-text">
                  Cover Image{" "}
                  <span className="font-normal text-muted">
                    (upload or paste URL; gradient used when blank)
                  </span>
                </label>
                <div className="flex gap-2">
                  <input
                    value={sCover}
                    onChange={(e) => setSCover(e.target.value)}
                    placeholder="https://... or upload an image"
                    className="min-w-0 flex-1 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                  />
                  <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-semibold text-text hover:border-brand-blue">
                    <Upload className="h-3.5 w-3.5 text-brand-blue" />
                    <span>{uploadingImage === "show" ? "Uploading..." : "Upload"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif,.heic,.heif"
                      onChange={(e) => void handleAssetUpload("show", e)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Order</label>
                <input
                  type="number"
                  value={sOrder}
                  onChange={(e) => setSOrder(Number.parseInt(e.target.value || "0", 10))}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-text">
                Link URL{" "}
                <span className="font-normal text-muted">
                  (optional; e.g. /politiq or https://...)
                </span>
              </label>
              <input
                value={sLink}
                onChange={(e) => setSLink(e.target.value)}
                placeholder="https://youtube.com/... or /shows/..."
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
              />
            </div>
            <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-text">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={sPublished}
                  onChange={(e) => setSPublished(e.target.checked)}
                  className="h-4 w-4 rounded accent-brand-blue"
                />
                <span>Published</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={sShowOnHomepage}
                  onChange={(e) => setSShowOnHomepage(e.target.checked)}
                  className="h-4 w-4 rounded accent-brand-blue"
                />
                <span>Show on homepage</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-on-brand"
              >
                {saving ? "Saving..." : "Save Show"}
              </button>
            </div>
          </form>
        </div>
      )}

      {videoModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-bg/70 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={saveVideo}
            className="w-full max-w-lg space-y-3.5 rounded-2xl border border-border bg-[var(--admin-card)] p-6 shadow-glass"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-text">
                {editingVideo ? "Edit Original Video" : "Add Original Video"}
              </h2>
              <button type="button" onClick={() => setVideoModal(false)} className="text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Title *</label>
                <input
                  required
                  value={vTitle}
                  onChange={(e) => {
                    setVTitle(e.target.value);
                    if (!editingVideo) setVSlug(slugify(e.target.value));
                  }}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Slug *</label>
                <input
                  required
                  value={vSlug}
                  onChange={(e) => setVSlug(e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 font-mono text-xs text-text"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Title (HI)</label>
                <input
                  value={vTitleHi}
                  onChange={(e) => setVTitleHi(e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Tag (HI)</label>
                <input
                  value={vTagHi}
                  onChange={(e) => setVTagHi(e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Tag *</label>
                <input
                  required
                  value={vTag}
                  onChange={(e) => setVTag(e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Duration</label>
                <input
                  value={vDuration}
                  onChange={(e) => setVDuration(e.target.value)}
                  placeholder="06:45"
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Order</label>
                <input
                  type="number"
                  value={vOrder}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value || "0", 10);
                    setVOrder(Number.isNaN(parsed) ? 0 : parsed);
                  }}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-text">
                YouTube URL or Video ID *
              </label>
              <input
                required
                type="text"
                value={vYoutube}
                onChange={(e) => {
                  const next = e.target.value;
                  setVYoutube(next);
                  const ytId = extractYouTubeVideoId(next);
                  if (ytId && (!vThumb.trim() || vThumb.includes("i.ytimg.com/vi/"))) {
                    setVThumb(buildYouTubeThumbnailUrl(ytId));
                  }
                }}
                placeholder="https://www.youtube.com/watch?v=... or 11-char ID"
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
              />
              <p className="mt-1 text-[11px] text-muted">
                Accepts watch, Shorts, youtu.be URLs or an 11-character YouTube video ID.
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-text">
                Thumbnail (auto-filled from YouTube ID if blank, or upload custom)
              </label>
              <div className="flex gap-2">
                <input
                  value={vThumb}
                  onChange={(e) => setVThumb(e.target.value)}
                  placeholder="https://i.ytimg.com/vi/.../hqdefault.jpg"
                  className="min-w-0 flex-1 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
                <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-semibold text-text hover:border-brand-blue">
                  <Upload className="h-3.5 w-3.5 text-brand-blue" />
                  <span>{uploadingImage === "video" ? "Uploading..." : "Upload"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif,.heic,.heif"
                    onChange={(e) => void handleAssetUpload("video", e)}
                    className="sr-only"
                  />
                </label>
              </div>
              {(vThumb.trim() || extractYouTubeVideoId(vYoutube)) && (
                <div className="relative mt-2 aspect-video w-40 overflow-hidden rounded-xl border border-border bg-surface">
                  <SafeImage
                    src={
                      vThumb.trim() ||
                      buildYouTubeThumbnailUrl(extractYouTubeVideoId(vYoutube) || "")
                    }
                    alt="YouTube video thumbnail preview"
                    fill
                    sizes="160px"
                    className="object-cover"
                  />
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-text">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={vPublished}
                  onChange={(e) => setVPublished(e.target.checked)}
                  className="h-4 w-4 rounded accent-brand-blue"
                />
                <span>Published</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={vShowOnHomepage}
                  onChange={(e) => setVShowOnHomepage(e.target.checked)}
                  className="h-4 w-4 rounded accent-brand-blue"
                />
                <span>Show on homepage</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVideoModal(false)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-on-brand"
              >
                {saving ? "Saving..." : "Save Video"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
