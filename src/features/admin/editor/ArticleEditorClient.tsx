"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type MouseEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, Eye, Plus, Save, Send, Upload } from "lucide-react";
import { computeReadTimeMinutes, slugify, stripHtmlToText } from "@/lib/editorial";
import { cn } from "@/lib/utils";
import { useAdminFeedback } from "../components/AdminToast";
import { MediaPickerModal } from "./MediaPickerModal";
import { TiptapEditor } from "./TiptapEditor";

export interface EditorCategoryOption {
  slug: string;
  label: string;
  subTags: string[];
}

export interface EditorAuthorOption {
  id: string;
  name: string;
}

export interface EditorInitialArticle {
  id?: string;
  title: string;
  titleHi: string;
  titleHighlight: string;
  slug: string;
  excerpt: string;
  excerptHi: string;
  language?: "en" | "hi";
  body: string;
  bodyHi?: string;
  keyPoints: string[];
  pullQuote?: string;
  pullQuoteHi?: string;
  category: string;
  tag: string;
  tags: string[];
  authorId: string;
  heroImage: {
    src: string;
    alt: string;
    caption: string;
    credit: string;
    focalPoint: { x: number; y: number };
  };
  thumbnailSrc?: string;
  status: "draft" | "published" | "scheduled" | "archived";
  scheduledAt: string;
  publishedAt?: string;
  readTimeMinutes?: number | "";
  isFeatured: boolean;
  featuredOrder: number;
  seo: {
    title: string;
    description: string;
    ogImage?: string;
  };
}

export function ArticleEditorClient({
  mode,
  initialArticle,
  categories,
  authors,
  availableTags,
  canChooseAuthor,
  maxFeatured,
}: {
  mode: "create" | "edit";
  initialArticle: EditorInitialArticle;
  categories: EditorCategoryOption[];
  authors: EditorAuthorOption[];
  availableTags: string[];
  canChooseAuthor: boolean;
  maxFeatured: number;
}) {
  const router = useRouter();
  const { notify } = useAdminFeedback();

  const [form, setForm] = useState<EditorInitialArticle>(initialArticle);
  const [slugLocked, setSlugLocked] = useState(mode === "edit");
  const [tagsPool, setTagsPool] = useState<string[]>(availableTags);
  const [newTagInput, setNewTagInput] = useState("");
  const [newKeyPoint, setNewKeyPoint] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState("");
  const [mediaModalCallback, setMediaModalCallback] = useState<
    ((url: string, alt: string) => void) | null
  >(null);

  const storageKey = `kbg-admin-draft-${initialArticle.id || "new"}`;

  // Restore local draft asynchronously after hydration for unsaved new articles
  useEffect(() => {
    if (mode !== "create") return;
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved) as EditorInitialArticle;
          if (parsed.title || parsed.body) {
            setForm(parsed);
            setAutosaveStatus("Restored local draft");
          }
        }
      } catch {
        // Ignore storage failures safely
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [mode, storageKey]);

  // Autosave draft periodically & warn on unload when dirty
  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(form));
        setAutosaveStatus(`Draft autosaved at ${new Date().toLocaleTimeString()}`);
      } catch {
        // Ignore quota errors
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [dirty, form, storageKey]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const currentCategory = categories.find((c) => c.slug === form.category) ?? categories[0];
  const subTagOptions = currentCategory?.subTags ?? [];

  const plainText = stripHtmlToText(form.body);
  const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
  const readingTime = computeReadTimeMinutes(form.body);

  function updateField<K extends keyof EditorInitialArticle>(key: K, val: EditorInitialArticle[K]) {
    setForm((prev) => ({ ...prev, [key]: val }));
    setDirty(true);
  }

  function handleTitleChange(nextTitle: string) {
    setForm((prev) => ({
      ...prev,
      title: nextTitle,
      slug: !slugLocked ? slugify(nextTitle) : prev.slug,
    }));
    setDirty(true);
  }

  function handleCategoryChange(nextSlug: string) {
    const nextCat = categories.find((c) => c.slug === nextSlug);
    const firstSub = nextCat?.subTags[0] ?? "";
    setForm((prev) => ({
      ...prev,
      category: nextSlug,
      tag: firstSub,
    }));
    setDirty(true);
  }

  async function handleHeroFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHero(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("alt", form.heroImage.alt || form.title || file.name);
      const res = await fetch("/api/admin/media", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        notify(data.error || "Image upload failed.", "error");
        return;
      }
      setForm((prev) => ({
        ...prev,
        heroImage: {
          ...prev.heroImage,
          src: data.url!,
          alt: prev.heroImage.alt || prev.title || file.name,
        },
      }));
      setDirty(true);
      notify("Hero image uploaded and optimized.", "success");
    } finally {
      setUploadingHero(false);
    }
  }

  const focalBoxRef = useRef<HTMLDivElement>(null);
  function handleFocalClick(e: MouseEvent<HTMLDivElement>) {
    if (!focalBoxRef.current) return;
    const rect = focalBoxRef.current.getBoundingClientRect();
    const x = Math.round(Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.round(Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100)));
    setForm((prev) => ({
      ...prev,
      heroImage: { ...prev.heroImage, focalPoint: { x, y } },
    }));
    setDirty(true);
  }

  function handleAddTag() {
    const clean = newTagInput.trim();
    if (!clean) return;
    if (!tagsPool.includes(clean)) setTagsPool((prev) => [...prev, clean]);
    if (!form.tags.includes(clean)) {
      updateField("tags", [...form.tags, clean]);
    }
    setNewTagInput("");
  }

  function toggleTag(tag: string) {
    const next = form.tags.includes(tag) ? form.tags.filter((t) => t !== tag) : [...form.tags, tag];
    updateField("tags", next);
  }

  function handleAddKeyPoint() {
    const clean = newKeyPoint.trim();
    if (!clean) return;
    updateField("keyPoints", [...form.keyPoints, clean].slice(0, 6));
    setNewKeyPoint("");
  }

  async function submitSave(overrideStatus?: EditorInitialArticle["status"]) {
    const effectiveStatus = overrideStatus ?? form.status;
    setSaving(true);
    try {
      const payload = {
        ...form,
        status: effectiveStatus,
        scheduledAt:
          effectiveStatus === "scheduled" && form.scheduledAt
            ? new Date(form.scheduledAt).toISOString()
            : null,
        publishedAt: form.publishedAt ? new Date(form.publishedAt).toISOString() : undefined,
        readTimeMinutes:
          typeof form.readTimeMinutes === "number" && form.readTimeMinutes > 0
            ? form.readTimeMinutes
            : undefined,
        thumbnail: form.thumbnailSrc?.trim()
          ? {
              src: form.thumbnailSrc.trim(),
              alt: form.heroImage.alt || form.title || "Article thumbnail",
            }
          : undefined,
        featuredOrder: form.isFeatured ? Math.max(1, form.featuredOrder || 1) : 0,
      };

      const url = mode === "edit" ? `/api/admin/articles/${form.id}` : "/api/admin/articles";
      const method = mode === "edit" ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { id?: string; slug?: string; error?: string };
      if (!res.ok) {
        notify(json.error || "Failed to save article.", "error");
        return;
      }

      localStorage.removeItem(storageKey);
      setDirty(false);
      notify(
        effectiveStatus === "published"
          ? "Article published live!"
          : effectiveStatus === "scheduled"
            ? "Article scheduled cleanly."
            : "Article saved.",
        "success"
      );

      if (mode === "create" && json.id) {
        router.push(`/admin/articles/${json.id}/edit`);
      } else {
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitSave();
  }

  return (
    <form onSubmit={handleFormSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/articles"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-[var(--admin-card)] text-text hover:bg-[var(--admin-card-subtle)]"
            aria-label="Back to articles"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-heading text-xl font-bold text-text md:text-2xl">
              {mode === "create" ? "Create New Article" : "Edit Article"}
            </h1>
            <p className="text-xs text-muted">
              {wordCount} words • {readingTime} min read
              {autosaveStatus ? ` • ${autosaveStatus}` : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {form.slug && (
            <Link
              href={`/article/${form.slug}?preview=1`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-[var(--admin-card)] px-3.5 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Preview</span>
            </Link>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => submitSave("draft")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-[var(--admin-card)] px-3.5 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Draft</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => submitSave("published")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-on-brand shadow-card hover:opacity-95 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{saving ? "Saving..." : "Publish"}</span>
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Editorial Column */}
        <div className="space-y-5 lg:col-span-8">
          <div className="space-y-4 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card">
            <div>
              <label htmlFor="art-title" className="mb-1.5 block text-xs font-semibold text-text">
                Headline *
              </label>
              <input
                id="art-title"
                required
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Enter a sharp, youth-first editorial headline..."
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2.5 font-heading text-base font-bold text-text focus:border-brand-blue focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="art-slug" className="text-xs font-semibold text-text">
                    URL Slug *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setSlugLocked(false);
                      updateField("slug", slugify(form.title));
                    }}
                    className="text-[11px] font-semibold text-brand-blue hover:underline"
                  >
                    Regenerate
                  </button>
                </div>
                <input
                  id="art-slug"
                  required
                  value={form.slug}
                  onChange={(e) => {
                    setSlugLocked(true);
                    updateField("slug", e.target.value.toLowerCase());
                  }}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 font-mono text-xs text-text focus:border-brand-blue focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="art-highlight"
                  className="mb-1.5 block text-xs font-semibold text-text"
                >
                  Hero Red Highlight Word (optional)
                </label>
                <input
                  id="art-highlight"
                  value={form.titleHighlight}
                  onChange={(e) => updateField("titleHighlight", e.target.value)}
                  placeholder="e.g. Privacy"
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="art-excerpt" className="mb-1.5 block text-xs font-semibold text-text">
                Dek / Excerpt *
              </label>
              <textarea
                id="art-excerpt"
                required
                rows={2}
                value={form.excerpt}
                onChange={(e) => updateField("excerpt", e.target.value)}
                placeholder="Two crisp sentences summarizing why this story matters..."
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2 text-sm text-text focus:border-brand-blue focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text">Story Body *</label>
              <TiptapEditor
                value={form.body}
                onChange={(html) => updateField("body", html)}
                onPickMediaImage={(cb) => setMediaModalCallback(() => cb)}
              />
            </div>

            {/* Key Takeaways */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text">
                Key Takeaways (auto-renders summary box on article page)
              </label>
              <div className="flex gap-2">
                <input
                  value={newKeyPoint}
                  onChange={(e) => setNewKeyPoint(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddKeyPoint();
                    }
                  }}
                  placeholder="Add concise bullet point..."
                  className="flex-1 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddKeyPoint}
                  className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </div>
              {form.keyPoints.length > 0 && (
                <ul className="mt-2 space-y-1.5">
                  {form.keyPoints.map((pt, idx) => (
                    <li
                      key={`${pt}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[var(--admin-card-subtle)] px-3 py-1.5 text-xs text-text"
                    >
                      <span>• {pt}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateField(
                            "keyPoints",
                            form.keyPoints.filter((_, i) => i !== idx)
                          )
                        }
                        className="text-muted hover:text-brand-red"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Optional Pull-Quote */}
            <div>
              <label
                htmlFor="art-pullquote"
                className="mb-1.5 block text-xs font-semibold text-text"
              >
                Pull-Quote (optional editorial highlight, separate from standfirst)
              </label>
              <textarea
                id="art-pullquote"
                rows={2}
                value={form.pullQuote || ""}
                onChange={(e) => updateField("pullQuote", e.target.value)}
                placeholder="One memorable quote or takeaway line to spotlight in a callout..."
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
              />
            </div>
          </div>

          {/* Bilingual (Hindi optional) + SEO Live Preview */}
          <div className="grid gap-5 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card md:grid-cols-2">
            <div className="space-y-3">
              <h2 className="font-heading text-sm font-bold text-text">Hindi Edition (Optional)</h2>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Title (HI)</label>
                <input
                  value={form.titleHi}
                  onChange={(e) => updateField("titleHi", e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Excerpt (HI)</label>
                <textarea
                  rows={2}
                  value={form.excerptHi}
                  onChange={(e) => updateField("excerptHi", e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  Hindi Article Body (Optional)
                </label>
                <TiptapEditor
                  value={form.bodyHi || ""}
                  onChange={(html) => updateField("bodyHi", html)}
                  onPickMediaImage={(cb) => setMediaModalCallback(() => cb)}
                />
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="font-heading text-sm font-bold text-text">SEO Metadata & Preview</h2>
              <input
                value={form.seo.title}
                onChange={(e) => updateField("seo", { ...form.seo, title: e.target.value })}
                placeholder="SEO title (defaults to Headline)"
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
              />
              <textarea
                rows={2}
                value={form.seo.description}
                onChange={(e) => updateField("seo", { ...form.seo, description: e.target.value })}
                placeholder="Meta description (defaults to Excerpt)"
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
              />
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  OG Share Image Override
                </label>
                <div className="flex gap-2">
                  <input
                    value={form.seo.ogImage || ""}
                    onChange={(e) => updateField("seo", { ...form.seo, ogImage: e.target.value })}
                    placeholder="Optional social share URL (defaults to Hero image)"
                    className="flex-1 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setMediaModalCallback(() => (url: string) => {
                        updateField("seo", { ...form.seo, ogImage: url });
                      })
                    }
                    className="rounded-xl border border-border px-2.5 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
                  >
                    Library
                  </button>
                </div>
              </div>
              <div className="rounded-xl border border-border bg-[var(--admin-card-subtle)] p-3">
                <p className="truncate text-[11px] text-muted">
                  khabarbygenz.in/article/{form.slug || "your-slug"}
                </p>
                <p className="truncate text-sm font-semibold text-brand-blue">
                  {form.seo.title || form.title || "Article Headline Preview"}
                </p>
                <p className="line-clamp-2 text-xs text-muted">
                  {form.seo.description || form.excerpt || "Meta description preview..."}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Settings Column */}
        <div className="space-y-5 lg:col-span-4">
          {/* Publishing Box */}
          <div className="space-y-3.5 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card">
            <h2 className="font-heading text-sm font-bold text-text">Publishing & Placement</h2>

            <div>
              <label htmlFor="art-status" className="mb-1 block text-xs font-semibold text-text">
                Status
              </label>
              <select
                id="art-status"
                value={form.status}
                onChange={(e) =>
                  updateField("status", e.target.value as EditorInitialArticle["status"])
                }
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-medium text-text focus:border-brand-blue focus:outline-none"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="scheduled">Scheduled</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="art-lang" className="mb-1 block text-xs font-semibold text-text">
                  Primary Language
                </label>
                <select
                  id="art-lang"
                  value={form.language || "en"}
                  onChange={(e) => updateField("language", e.target.value === "hi" ? "hi" : "en")}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-medium text-text focus:border-brand-blue focus:outline-none"
                >
                  <option value="en">English (EN)</option>
                  <option value="hi">Hindi (HI)</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="art-readtime"
                  className="mb-1 block text-xs font-semibold text-text"
                >
                  Read Time Override (min)
                </label>
                <input
                  id="art-readtime"
                  type="number"
                  min={1}
                  max={120}
                  value={form.readTimeMinutes ?? ""}
                  onChange={(e) =>
                    updateField(
                      "readTimeMinutes",
                      e.target.value ? Number.parseInt(e.target.value, 10) : ""
                    )
                  }
                  placeholder={`Auto (${readingTime}m)`}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="art-pubdate" className="mb-1 block text-xs font-semibold text-text">
                Published Date &amp; Time (Optional Override)
              </label>
              <input
                id="art-pubdate"
                type="datetime-local"
                value={form.publishedAt || ""}
                onChange={(e) => updateField("publishedAt", e.target.value)}
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
              />
            </div>

            {form.status === "scheduled" && (
              <div>
                <label htmlFor="art-sched" className="mb-1 block text-xs font-semibold text-text">
                  Schedule Date & Time *
                </label>
                <input
                  id="art-sched"
                  type="datetime-local"
                  required
                  value={form.scheduledAt}
                  onChange={(e) => updateField("scheduledAt", e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                />
              </div>
            )}

            <div className="rounded-xl border border-border bg-[var(--admin-card-subtle)] p-3">
              <label className="flex items-center justify-between gap-2 text-xs font-semibold text-text">
                <span>Featured in Homepage Hero</span>
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setForm((prev) => ({
                      ...prev,
                      isFeatured: checked,
                      featuredOrder: checked ? Math.max(1, prev.featuredOrder || 1) : 0,
                    }));
                    setDirty(true);
                  }}
                  className="h-4 w-4 rounded accent-brand-blue"
                />
              </label>
              {form.isFeatured && (
                <div className="mt-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="feat-order" className="text-xs text-muted">
                      Hero Slide Order (1–{maxFeatured})
                    </label>
                    <input
                      id="feat-order"
                      type="number"
                      min={1}
                      max={maxFeatured}
                      value={form.featuredOrder || 1}
                      onChange={(e) =>
                        updateField("featuredOrder", Number.parseInt(e.target.value || "1", 10))
                      }
                      className="w-16 rounded-lg border border-border bg-[var(--admin-card)] px-2 py-1 text-center text-xs text-text"
                    />
                  </div>
                  <p className="flex items-center gap-1.5 text-[11px] text-[var(--admin-status-amber-text)]">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>Hero allows at most {maxFeatured} featured stories at a time.</span>
                  </p>
                </div>
              )}
            </div>

            {canChooseAuthor && (
              <div>
                <label htmlFor="art-author" className="mb-1 block text-xs font-semibold text-text">
                  Author
                </label>
                <select
                  id="art-author"
                  value={form.authorId}
                  onChange={(e) => updateField("authorId", e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-medium text-text focus:border-brand-blue focus:outline-none"
                >
                  {authors.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Taxonomy Box */}
          <div className="space-y-3.5 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card">
            <h2 className="font-heading text-sm font-bold text-text">Category & Tags</h2>

            <div>
              <label htmlFor="art-cat" className="mb-1 block text-xs font-semibold text-text">
                Category *
              </label>
              <select
                id="art-cat"
                value={form.category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-medium text-text focus:border-brand-blue focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {subTagOptions.length > 0 && (
              <div>
                <label htmlFor="art-subtag" className="mb-1 block text-xs font-semibold text-text">
                  Primary Sub-Tag
                </label>
                <select
                  id="art-subtag"
                  value={form.tag}
                  onChange={(e) => updateField("tag", e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-medium text-text focus:border-brand-blue focus:outline-none"
                >
                  <option value="">None</option>
                  {subTagOptions.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-text">Article Tags</label>
              <div className="flex gap-1.5">
                <input
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  placeholder="Create or add tag..."
                  className="flex-1 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-2.5 py-1.5 text-xs text-text focus:border-brand-blue focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="rounded-xl border border-border px-2.5 py-1.5 text-xs font-semibold text-text"
                >
                  Add
                </button>
              </div>
              <div className="mt-2.5 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                {tagsPool.map((t) => {
                  const selected = form.tags.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => toggleTag(t)}
                      className={cn(
                        "rounded-pill px-2.5 py-0.5 text-[11px] font-semibold transition-colors",
                        selected
                          ? "bg-brand-blue text-on-brand"
                          : "bg-[var(--admin-card-subtle)] text-muted hover:text-text"
                      )}
                    >
                      #{t}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Hero Image + Focal Point Picker */}
          <div className="space-y-3.5 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card">
            <h2 className="font-heading text-sm font-bold text-text">Hero Image & Focal Point</h2>

            <div className="flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand-blue px-3 py-2 text-xs font-semibold text-on-brand">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingHero ? "Uploading..." : "Upload File"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={handleHeroFileUpload}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  setMediaModalCallback(() => (url: string, alt: string) => {
                    setForm((prev) => ({
                      ...prev,
                      heroImage: {
                        ...prev.heroImage,
                        src: url,
                        alt: prev.heroImage.alt || alt,
                      },
                    }));
                    setDirty(true);
                  })
                }
                className="rounded-xl border border-border px-3 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
              >
                Choose from Library
              </button>
            </div>

            {form.heroImage.src && (
              <div>
                <p className="mb-1 text-[11px] text-muted">
                  Click preview to set focal point ({form.heroImage.focalPoint.x}%,{" "}
                  {form.heroImage.focalPoint.y}%)
                </p>
                <div
                  ref={focalBoxRef}
                  onClick={handleFocalClick}
                  className="relative aspect-video w-full cursor-crosshair overflow-hidden rounded-xl border border-border bg-[var(--admin-card-subtle)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={form.heroImage.src}
                    alt={form.heroImage.alt || "Hero preview"}
                    className="h-full w-full object-cover"
                    style={{
                      objectPosition: `${form.heroImage.focalPoint.x}% ${form.heroImage.focalPoint.y}%`,
                    }}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand-white bg-brand-red shadow-card"
                    style={{
                      left: `${form.heroImage.focalPoint.x}%`,
                      top: `${form.heroImage.focalPoint.y}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Image URL</label>
              <input
                value={form.heroImage.src}
                onChange={(e) =>
                  updateField("heroImage", { ...form.heroImage, src: e.target.value })
                }
                placeholder="/uploads/... or /mock/..."
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Alt Text *</label>
              <input
                required
                value={form.heroImage.alt}
                onChange={(e) =>
                  updateField("heroImage", { ...form.heroImage, alt: e.target.value })
                }
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Caption & Credit</label>
              <input
                value={form.heroImage.caption}
                onChange={(e) =>
                  updateField("heroImage", { ...form.heroImage, caption: e.target.value })
                }
                placeholder="Photo caption displayed under article image"
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                Card Cover Image Override (Optional)
              </label>
              <div className="flex gap-2">
                <input
                  value={form.thumbnailSrc || ""}
                  onChange={(e) => updateField("thumbnailSrc", e.target.value)}
                  placeholder="Optional card thumbnail (defaults to Hero image)"
                  className="flex-1 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    setMediaModalCallback(() => (url: string) => {
                      updateField("thumbnailSrc", url);
                    })
                  }
                  className="rounded-xl border border-border px-2.5 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
                >
                  Library
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <MediaPickerModal
        open={Boolean(mediaModalCallback)}
        onClose={() => setMediaModalCallback(null)}
        onSelect={(url, alt) => {
          mediaModalCallback?.(url, alt);
        }}
      />
    </form>
  );
}
