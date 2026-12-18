"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type MouseEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  Copy,
  History,
  ImageIcon,
  Languages,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings2,
  Trash2,
  Upload,
  Eye,
  X,
} from "lucide-react";
import type { TranslationProviderStatus } from "@/server/services/translation/types";
import {
  computeReadTimeMinutes,
  deriveImageAltText,
  istDateTimeToUtcIso,
  slugifyEditorialHeadline,
  stripHtmlToText,
  utcToIstDateAndTime,
} from "@/lib/editorial";
import { cn } from "@/lib/utils";
import { useAdminFeedback } from "../components/AdminToast";
import { AdvancedSeoPanel } from "./AdvancedSeoPanel";
import { LivePreviewModal, RevisionHistoryModal } from "./EditorWorkflowModals";
import { InternalLinksPanel } from "./InternalLinksPanel";
import { MediaPickerModal } from "./MediaPickerModal";
import { TiptapEditor, type TiptapEditorHandle } from "./TiptapEditor";
import { uploadImageFileWithProgress } from "./uploadMedia";

export interface EditorCategoryOption {
  slug: string;
  label: string;
  subTags: string[];
}

export interface EditorAuthorOption {
  id: string;
  name: string;
  email?: string;
  slug?: string;
}

export interface EditorRelatedCandidate {
  id: string;
  title: string;
  slug: string;
  category: string;
}

export interface EditorHindiTranslation {
  heroHighlight: string;
  keyPoints: string[];
  coverAlt: string;
  coverCaption: string;
  seoTitle: string;
  seoDescription: string;
  seoOgTitle?: string;
  seoOgDescription?: string;
  focusKeyword?: string;
  keywords?: string[];
}

export interface EditorTranslationLangMeta {
  source?: "manual" | "auto";
  sourceLang?: "en" | "hi";
  translatedAt?: string;
  edited?: boolean;
  reviewed?: boolean;
  jobStatus?: "idle" | "pending" | "pending-retry" | "done" | "failed";
  jobError?: string;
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
  displayMode?: "toggle" | "stacked";
  body: string;
  bodyHi?: string;
  keyPoints: string[];
  pullQuote?: string;
  pullQuoteHi?: string;
  translationsHi?: EditorHindiTranslation;
  category: string;
  tag: string;
  tagHi?: string;
  tags: string[];
  authorId: string;
  coAuthorIds?: string[];
  heroImage: {
    src: string;
    alt: string;
    caption: string;
    credit: string;
    focalPoint: { x: number; y: number };
  };
  heroImageStyle?: "photo" | "graphic";
  thumbnailSrc?: string;
  status: "draft" | "published" | "scheduled" | "archived";
  reviewRequested?: boolean;
  showInHero?: boolean;
  allowComments?: boolean;
  relatedArticleIds?: string[];
  scheduledAt: string;
  publishedAt?: string;
  readTimeMinutes?: number | "";
  isFeatured: boolean;
  featuredOrder: number;
  seo: {
    title: string;
    description: string;
    ogTitle?: string;
    ogDescription?: string;
    ogImage?: string;
    focusKeyword?: string;
    keywords?: string[];
    canonicalUrl?: string;
  };
  autoTranslate?: boolean | null;
  translationJob?: {
    status: "idle" | "pending" | "pending-retry" | "done" | "failed";
    sourceLang?: "en" | "hi";
    targetLang?: "en" | "hi";
    lastError?: string;
  };
  translationMeta?: {
    en?: EditorTranslationLangMeta;
    hi?: EditorTranslationLangMeta;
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
  currentUserRole = "editor",
  currentUserId = "staff",
  translationStatus: initialTranslationStatus,
}: {
  mode: "create" | "edit";
  initialArticle: EditorInitialArticle;
  categories: EditorCategoryOption[];
  authors: EditorAuthorOption[];
  availableTags: string[];
  canChooseAuthor: boolean;
  maxFeatured: number;
  currentUserRole?: "super_admin" | "editor" | "author";
  currentUserId?: string;
  relatedCandidates?: EditorRelatedCandidate[];
  translationStatus?: TranslationProviderStatus;
  globalAutoTranslate?: boolean;
}) {
  const router = useRouter();
  const { notify } = useAdminFeedback();

  const [form, setForm] = useState<EditorInitialArticle>(initialArticle);
  const [writingLang, setWritingLang] = useState<"en" | "hi">(() => {
    const enPopulated =
      Boolean(initialArticle.title?.trim()) ||
      stripHtmlToText(initialArticle.body || "").length >= 5;
    const hiPopulated =
      Boolean(initialArticle.titleHi?.trim()) ||
      stripHtmlToText(initialArticle.bodyHi || "").length >= 5;
    if (initialArticle.language === "hi" && (hiPopulated || !enPopulated)) return "hi";
    return "en";
  });
  const [slugLocked, setSlugLocked] = useState(
    mode === "edit" && Boolean(initialArticle.slug?.trim())
  );
  const [tagsPool, setTagsPool] = useState<string[]>(availableTags);
  const [tagSearchInput, setTagSearchInput] = useState("");
  const [newKeyPoint, setNewKeyPoint] = useState("");
  const [newKeyPointHi, setNewKeyPointHi] = useState("");
  const [extrasOpen, setExtrasOpen] = useState(
    () =>
      Boolean(initialArticle.keyPoints?.length) ||
      Boolean(initialArticle.pullQuote?.trim()) ||
      Boolean(initialArticle.pullQuoteHi?.trim()) ||
      Boolean(initialArticle.translationsHi?.keyPoints?.length)
  );
  const [advancedAdminOpen, setAdvancedAdminOpen] = useState(false);

  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [retryingTranslation, setRetryingTranslation] = useState(false);
  const [translationStatus, setTranslationStatus] = useState<TranslationProviderStatus | undefined>(
    initialTranslationStatus
  );

  const [uploadingHero, setUploadingHero] = useState(false);
  const [heroUploadStage, setHeroUploadStage] = useState<"optimizing" | "uploading" | null>(null);
  const [heroUploadPercent, setHeroUploadPercent] = useState<number | null>(null);
  const [heroUploadError, setHeroUploadError] = useState("");
  const [failedHeroFile, setFailedHeroFile] = useState<File | null>(null);

  const [autosaveStatus, setAutosaveStatus] = useState("");
  const [publishedAtTouched, setPublishedAtTouched] = useState(false);
  const [mediaModalCallback, setMediaModalCallback] = useState<
    ((url: string, alt: string) => void) | null
  >(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [revisionsOpen, setRevisionsOpen] = useState(false);

  const savingRef = useRef(false);
  const autosaveInFlightRef = useRef(false);
  const autosaveAbortRef = useRef<AbortController | null>(null);
  const focalBoxRef = useRef<HTMLDivElement>(null);
  const enEditorHandleRef = useRef<TiptapEditorHandle | null>(null);
  const hiEditorHandleRef = useRef<TiptapEditorHandle | null>(null);

  const defaultHiMeta: EditorHindiTranslation = {
    heroHighlight: "",
    keyPoints: [],
    coverAlt: "",
    coverCaption: "",
    seoTitle: "",
    seoDescription: "",
    ...(form.translationsHi ?? {}),
  };

  // Scope local draft recovery strictly to (currentUserId, articleId)
  const storageKey = `kbg-admin-draft-${currentUserId}-${initialArticle.id || "new"}`;

  function pruneOldLocalDrafts(activeKey: string, forceEvictForQuota = false) {
    try {
      const entries: Array<{ key: string; ts: number; isUnsavedNew: boolean }> = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith("kbg-admin-draft-") || k === activeKey) continue;
        let ts = 0;
        try {
          const parsed = JSON.parse(localStorage.getItem(k) || "{}") as { _draftSavedAt?: number };
          ts = typeof parsed._draftSavedAt === "number" ? parsed._draftSavedAt : 0;
        } catch {
          ts = 0;
        }
        entries.push({ key: k, ts, isUnsavedNew: k.endsWith("-new") });
      }
      // Never silently discard genuine unsaved "-new" drafts unless storage quota is exhausted
      const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const existingArticleBackups = entries.filter((entry) => !entry.isUnsavedNew);
      existingArticleBackups.sort((a, b) => b.ts - a.ts);
      existingArticleBackups.forEach((entry, idx) => {
        if (forceEvictForQuota || idx >= 5 || (entry.ts > 0 && entry.ts < cutoff)) {
          localStorage.removeItem(entry.key);
        }
      });
    } catch {
      // Ignore storage inspection issues
    }
  }

  function buildSavePayload(
    effectiveStatus: EditorInitialArticle["status"],
    reviewRequestedFlag: boolean,
    scheduledUtcIso: string | null,
    publishedUtcIso?: string,
    isAutosaveFlag = false
  ) {
    const cleanExplicitSlug = form.slug.trim();
    const autoSlug = slugifyEditorialHeadline(form.title, form.titleHi);
    const effectiveSlug =
      mode === "edit" && initialArticle.slug
        ? cleanExplicitSlug || initialArticle.slug
        : slugLocked
          ? cleanExplicitSlug || autoSlug
          : "";

    const enDerivedAlt =
      form.heroImage.alt?.trim() ||
      deriveImageAltText({
        caption: form.heroImage.caption,
        headline: form.title.trim() || form.titleHi.trim(),
        fallback: "Khabar By GenZ article cover",
      });
    const hiDerivedAlt =
      defaultHiMeta.coverAlt?.trim() ||
      deriveImageAltText({
        caption: defaultHiMeta.coverCaption,
        headline: form.titleHi.trim() || form.title.trim(),
        fallback: enDerivedAlt,
      });

    return {
      ...form,
      slug: effectiveSlug,
      language: form.language ?? writingLang,
      displayMode: "toggle" as const,
      autoTranslate: form.autoTranslate ?? null,
      isAutosave: isAutosaveFlag,
      showInHero: true,
      heroImage: {
        ...form.heroImage,
        alt: enDerivedAlt,
        credit: "",
      },
      heroImageStyle: form.heroImageStyle ?? "photo",
      translations: {
        en: {
          title: form.title || "",
          standfirst: form.excerpt || "",
          body: form.body || "",
          heroHighlight: form.titleHighlight || "",
          keyPoints: form.keyPoints || [],
          pullQuote: form.pullQuote || "",
          coverAlt: enDerivedAlt,
          coverCaption: form.heroImage.caption || "",
          seoTitle: form.seo.title || "",
          seoDescription: form.seo.description || "",
          seoOgTitle: form.seo.ogTitle || "",
          seoOgDescription: form.seo.ogDescription || "",
          focusKeyword: form.seo.focusKeyword || "",
          keywords: form.seo.keywords || [],
        },
        hi: {
          title: form.titleHi || "",
          standfirst: form.excerptHi || "",
          body: form.bodyHi || "",
          heroHighlight: defaultHiMeta.heroHighlight || "",
          keyPoints: defaultHiMeta.keyPoints,
          pullQuote: form.pullQuoteHi || "",
          coverAlt: hiDerivedAlt,
          coverCaption: defaultHiMeta.coverCaption || "",
          seoTitle: defaultHiMeta.seoTitle || "",
          seoDescription: defaultHiMeta.seoDescription || "",
          seoOgTitle: defaultHiMeta.seoOgTitle || "",
          seoOgDescription: defaultHiMeta.seoOgDescription || "",
          focusKeyword: defaultHiMeta.focusKeyword || "",
          keywords: defaultHiMeta.keywords || [],
        },
      },
      status: effectiveStatus,
      reviewRequested: reviewRequestedFlag,
      scheduledAt: effectiveStatus === "scheduled" ? scheduledUtcIso : null,
      publishedAt: publishedUtcIso || undefined,
      readTimeMinutes: undefined,
      thumbnail: form.thumbnailSrc?.trim()
        ? {
            src: form.thumbnailSrc.trim(),
            alt: enDerivedAlt,
          }
        : undefined,
      featuredOrder: form.isFeatured ? Math.max(1, form.featuredOrder || 1) : 0,
    };
  }

  useEffect(() => {
    if (mode !== "create") return;
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved) as EditorInitialArticle & { _draftSavedAt?: number };
          if (parsed.title || parsed.titleHi || parsed.body || parsed.bodyHi) {
            setForm({
              ...parsed,
              id: undefined,
              status: "draft",
              slug: "",
              publishedAt: utcToIstDateAndTime(new Date()).combined,
            });
            setSlugLocked(false);
            if (parsed.language === "hi" && !parsed.title && parsed.titleHi) {
              setWritingLang("hi");
            }
            setAutosaveStatus("Restored local draft");
          }
        }
      } catch {
        // Ignore storage failures cleanly
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [mode, storageKey]);

  useEffect(() => {
    if (!dirty) return;
    const localTimer = setTimeout(() => {
      try {
        pruneOldLocalDrafts(storageKey);
        localStorage.setItem(storageKey, JSON.stringify({ ...form, _draftSavedAt: Date.now() }));
        setAutosaveStatus(`Draft cached ${new Date().toLocaleTimeString()}`);
      } catch {
        // Retry once after evicting cached drafts on quota pressure
        try {
          pruneOldLocalDrafts(storageKey, true);
          localStorage.setItem(storageKey, JSON.stringify({ ...form, _draftSavedAt: Date.now() }));
        } catch {
          // Ignore quota errors
        }
      }
    }, 1500);

    const canServerAutosave =
      mode === "edit" &&
      Boolean(form.id) &&
      form.status === "draft" &&
      ((form.title.trim().length >= 5 && stripHtmlToText(form.body || "").length >= 5) ||
        ((form.titleHi || "").trim().length >= 3 &&
          stripHtmlToText(form.bodyHi || "").length >= 5));

    const serverTimer = canServerAutosave
      ? setTimeout(async () => {
          if (savingRef.current || autosaveInFlightRef.current || !form.id) return;
          autosaveInFlightRef.current = true;
          const controller = new AbortController();
          autosaveAbortRef.current = controller;
          try {
            const payload = buildSavePayload(
              "draft",
              form.reviewRequested ?? false,
              null,
              undefined,
              true
            );
            const res = await fetch(`/api/admin/articles/${form.id}`, {
              method: "PATCH",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(payload),
              signal: controller.signal,
            });
            if (res.ok) {
              setDirty(false);
              try {
                localStorage.removeItem(storageKey);
              } catch {
                // ignore
              }
              setAutosaveStatus(`Autosaved ${new Date().toLocaleTimeString()}`);
            }
          } catch {
            // Silent ignore on abort / transient background autosave
          } finally {
            autosaveInFlightRef.current = false;
            if (autosaveAbortRef.current === controller) {
              autosaveAbortRef.current = null;
            }
          }
        }, 3500)
      : undefined;

    return () => {
      clearTimeout(localTimer);
      if (serverTimer) clearTimeout(serverTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, form, mode, storageKey]);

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

  const enPlain = stripHtmlToText(form.body || "");
  const enWordCount = enPlain ? enPlain.split(/\s+/).filter(Boolean).length : 0;
  const enReadTime = computeReadTimeMinutes(form.body || "", "en");
  const enReady = form.title.trim().length >= 5 && enPlain.length >= 5;

  const hiPlain = stripHtmlToText(form.bodyHi || "");
  const hiWordCount = hiPlain ? hiPlain.split(/\s+/).filter(Boolean).length : 0;
  const hiReadTime = computeReadTimeMinutes(form.bodyHi || "", "hi");
  const hiReady = (form.titleHi || "").trim().length >= 3 && hiPlain.length >= 5;

  const activeWordCount = writingLang === "hi" ? hiWordCount : enWordCount;
  const activeReadTime = writingLang === "hi" ? hiReadTime : enReadTime;

  const uniqueAuthors = useMemo(() => {
    const byId = new Map<string, EditorAuthorOption>();
    for (const a of authors) {
      if (a?.id && !byId.has(a.id)) byId.set(a.id, a);
    }
    const list = Array.from(byId.values());
    const nameCounts = new Map<string, number>();
    for (const a of list) {
      const key = a.name.trim().toLowerCase();
      nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
    }
    return list.map((a) => {
      const hasDupName = (nameCounts.get(a.name.trim().toLowerCase()) ?? 0) > 1;
      return {
        ...a,
        displayName: hasDupName ? `${a.name} (${a.email || a.slug || a.id.slice(-4)})` : a.name,
      };
    });
  }, [authors]);

  function updateField<K extends keyof EditorInitialArticle>(key: K, val: EditorInitialArticle[K]) {
    setForm((prev) => ({ ...prev, [key]: val }));
    setDirty(true);
  }

  function updateHiMeta<K extends keyof EditorHindiTranslation>(
    key: K,
    val: EditorHindiTranslation[K]
  ) {
    setForm((prev) => ({
      ...prev,
      translationsHi: {
        heroHighlight: prev.translationsHi?.heroHighlight ?? "",
        keyPoints: prev.translationsHi?.keyPoints ?? [],
        coverAlt: prev.translationsHi?.coverAlt ?? "",
        coverCaption: prev.translationsHi?.coverCaption ?? "",
        seoTitle: prev.translationsHi?.seoTitle ?? "",
        seoDescription: prev.translationsHi?.seoDescription ?? "",
        [key]: val,
      },
    }));
    setDirty(true);
  }

  function handleLanguageSwitch(nextLang: "en" | "hi") {
    setWritingLang(nextLang);
    if (mode === "create") {
      setForm((prev) => ({ ...prev, language: nextLang }));
    }
  }

  function handleTitleChange(nextTitle: string, lang: "en" | "hi") {
    if (lang === "hi") {
      setForm((prev) => ({
        ...prev,
        titleHi: nextTitle,
        slug:
          !slugLocked && mode === "create" && !prev.title.trim()
            ? slugifyEditorialHeadline("", nextTitle)
            : prev.slug,
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        title: nextTitle,
        slug:
          !slugLocked && mode === "create"
            ? slugifyEditorialHeadline(nextTitle, prev.titleHi)
            : prev.slug,
      }));
    }
    setDirty(true);
  }

  function handleCategoryChange(nextSlug: string) {
    const cat = categories.find((c) => c.slug === nextSlug);
    setForm((prev) => ({
      ...prev,
      category: nextSlug,
      tag: cat?.subTags[0] ?? "",
    }));
    setDirty(true);
  }

  async function uploadHeroFile(file: File) {
    setUploadingHero(true);
    setHeroUploadStage("optimizing");
    setHeroUploadPercent(5);
    setHeroUploadError("");
    setFailedHeroFile(null);
    const derivedAlt = deriveImageAltText({
      caption: form.heroImage.caption,
      headline: form.title || form.titleHi,
      fallback: "Editorial photograph",
    });
    try {
      const data = await uploadImageFileWithProgress(
        file,
        derivedAlt,
        (pct) => setHeroUploadPercent(pct),
        {
          kind: "cover",
          caption: form.heroImage.caption,
          onStage: (stage) => setHeroUploadStage(stage),
        }
      );
      setHeroUploadError("");
      setFailedHeroFile(null);
      setForm((prev) => ({
        ...prev,
        heroImage: {
          ...prev.heroImage,
          src: data.url,
          alt: deriveImageAltText({
            caption: prev.heroImage.caption,
            headline: prev.title || prev.titleHi,
            fallback: derivedAlt,
          }),
          credit: "",
        },
      }));
      setDirty(true);
      notify("Cover image uploaded and saved to Media Library.", "success");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Cover image upload failed.";
      setHeroUploadError(message);
      setFailedHeroFile(file);
      notify(message, "error");
    } finally {
      setUploadingHero(false);
      setHeroUploadStage(null);
      setHeroUploadPercent(null);
    }
  }

  async function handleHeroFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await uploadHeroFile(file);
  }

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

  function addTagByName(rawTag: string) {
    const clean = rawTag.trim().replace(/^#+/, "").replace(/\s+/g, " ");
    if (!clean || clean.length < 2) return;
    if (form.tags.length >= 12) return;
    if (!tagsPool.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setTagsPool((prev) => [...prev, clean]);
    }
    if (!form.tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      updateField("tags", [...form.tags, clean].slice(0, 12));
    }
    setTagSearchInput("");
  }

  function removeSelectedTag(tag: string) {
    updateField(
      "tags",
      form.tags.filter((t) => t !== tag)
    );
  }

  const filteredTagSuggestions = useMemo(() => {
    const q = tagSearchInput.trim().toLowerCase();
    const selectedSet = new Set(form.tags.map((t) => t.toLowerCase()));
    return tagsPool
      .filter((t) => !selectedSet.has(t.toLowerCase()))
      .filter((t) => (!q ? true : t.toLowerCase().includes(q)))
      .slice(0, 12);
  }, [tagsPool, form.tags, tagSearchInput]);

  function handleAddKeyPoint() {
    const clean = newKeyPoint.trim();
    if (!clean) return;
    updateField("keyPoints", [...form.keyPoints, clean].slice(0, 6));
    setNewKeyPoint("");
  }

  function handleAddKeyPointHi() {
    const clean = newKeyPointHi.trim();
    if (!clean) return;
    updateHiMeta("keyPoints", [...defaultHiMeta.keyPoints, clean].slice(0, 6));
    setNewKeyPointHi("");
  }

  async function handleRetryAutoTranslation() {
    if (!form.id) return;
    const sourceLang: "en" | "hi" =
      enReady && !hiReady ? "en" : hiReady && !enReady ? "hi" : writingLang;
    const targetLang: "en" | "hi" = sourceLang === "en" ? "hi" : "en";
    setRetryingTranslation(true);
    try {
      const res = await fetch(`/api/admin/articles/${form.id}/translate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "retry",
          sourceLang,
          targetLang,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        translationStatus?: TranslationProviderStatus;
        article?: {
          title?: string;
          excerpt?: string;
          body?: string;
          titleHi?: string;
          excerptHi?: string;
          bodyHi?: string;
          translationJob?: EditorInitialArticle["translationJob"];
          translations?: {
            en?: EditorTranslationLangMeta;
            hi?: EditorTranslationLangMeta;
          };
        };
      };
      if (json.translationStatus) setTranslationStatus(json.translationStatus);
      if (!res.ok) {
        notify(json.error || "Translation retry could not complete yet.", "error");
        return;
      }
      if (json.article) {
        const a = json.article;
        setForm((prev) => ({
          ...prev,
          title: a.title || prev.title,
          excerpt: a.excerpt || prev.excerpt,
          body: a.body || prev.body,
          titleHi: a.titleHi ?? prev.titleHi,
          excerptHi: a.excerptHi ?? prev.excerptHi,
          bodyHi: a.bodyHi ?? prev.bodyHi,
          translationJob: a.translationJob ?? { status: "done" },
          translationMeta: {
            en: a.translations?.en ?? prev.translationMeta?.en,
            hi: a.translations?.hi ?? prev.translationMeta?.hi,
          },
        }));
      }
      notify("Bilingual translation completed!", "success");
      router.refresh();
    } finally {
      setRetryingTranslation(false);
    }
  }

  async function handleDuplicateArticle() {
    if (!form.id) return;
    setDuplicating(true);
    try {
      const res = await fetch(`/api/admin/articles/${form.id}/duplicate`, { method: "POST" });
      const json = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !json.id) {
        notify(json.error || "Failed to duplicate article.", "error");
        return;
      }
      notify("Article duplicated as draft.", "success");
      router.push(`/admin/articles/${json.id}/edit`);
    } finally {
      setDuplicating(false);
    }
  }

  async function submitSave(
    overrideStatus?: EditorInitialArticle["status"],
    extraFlags?: { reviewRequested?: boolean }
  ) {
    if (savingRef.current) return;

    const hasEnMinimal = form.title.trim().length >= 5 && enPlain.length >= 5;
    const hasHiMinimal = (form.titleHi || "").trim().length >= 3 && hiPlain.length >= 5;
    if (!hasEnMinimal && !hasHiMinimal) {
      notify("Write a headline and article content in English or Hindi before saving.", "error");
      return;
    }

    let effectiveStatus = overrideStatus ?? form.status;
    if (effectiveStatus === "published" || effectiveStatus === "scheduled") {
      if (!enReady && !hiReady) {
        notify("Publishing requires a headline and body in English or Hindi.", "error");
        return;
      }
      if (!form.heroImage.src.trim()) {
        notify("Upload or select a cover image before publishing.", "error");
        return;
      }
      if (uploadingHero) {
        notify("Wait for the cover image upload to finish before publishing.", "error");
        return;
      }
      if (heroUploadError) {
        notify(
          `Cover image upload failed (${heroUploadError}). Retry or dismiss the error first.`,
          "error"
        );
        return;
      }
    }

    if (
      currentUserRole === "author" &&
      (effectiveStatus === "published" || effectiveStatus === "scheduled")
    ) {
      notify("Authors submit drafts for editorial review before publishing.", "error");
      return;
    }

    let scheduledUtcIso: string | null = null;
    let publishedUtcIso: string | undefined = undefined;

    if (effectiveStatus === "scheduled") {
      if (!form.scheduledAt?.trim()) {
        notify("Select a future IST date and time to schedule.", "error");
        return;
      }
      scheduledUtcIso = istDateTimeToUtcIso(form.scheduledAt);
      if (!scheduledUtcIso || new Date(scheduledUtcIso).getTime() <= Date.now()) {
        notify("Scheduled IST date and time must be in the future.", "error");
        return;
      }
    } else if (effectiveStatus === "published") {
      const shouldUsePickerValue = publishedAtTouched || initialArticle.status === "published";
      const candidateUtc =
        shouldUsePickerValue && form.publishedAt?.trim()
          ? istDateTimeToUtcIso(form.publishedAt)
          : undefined;
      if (candidateUtc && new Date(candidateUtc).getTime() > Date.now() + 60_000) {
        effectiveStatus = "scheduled";
        scheduledUtcIso = candidateUtc;
      } else if (candidateUtc) {
        publishedUtcIso = candidateUtc;
      }
    }

    savingRef.current = true;
    setSaving(true);
    if (autosaveAbortRef.current) {
      autosaveAbortRef.current.abort();
      autosaveAbortRef.current = null;
    }
    try {
      const payload = buildSavePayload(
        effectiveStatus,
        extraFlags?.reviewRequested ?? form.reviewRequested ?? false,
        scheduledUtcIso,
        publishedUtcIso ?? undefined
      );

      const url = mode === "edit" ? `/api/admin/articles/${form.id}` : "/api/admin/articles";
      const method = mode === "edit" ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const rawText = await res.text().catch(() => "");
      let json: {
        id?: string;
        slug?: string;
        error?: string;
        requestId?: string;
        translationQueued?: boolean;
      } = {};
      if (rawText) {
        try {
          json = JSON.parse(rawText) as typeof json;
        } catch {
          json = {};
        }
      }

      if (!res.ok) {
        const reqRef = json.requestId || res.headers.get("x-request-id") || "";
        const refSuffix = reqRef ? ` (Ref: ${reqRef})` : "";
        let friendlyError =
          json.error || "Unable to publish right now. Your draft has been preserved.";
        if (res.status === 401) {
          friendlyError = "Your session has expired. Please sign in again.";
        } else if (res.status === 409) {
          friendlyError = json.error || "An article with this URL already exists.";
        } else if (res.status === 413) {
          friendlyError =
            "Article content exceeded the upload size limit. Please reduce embedded data and retry.";
        } else if (res.status === 429) {
          const retryAfter = res.headers.get("retry-after");
          friendlyError = retryAfter
            ? `Too many requests. Please try again in ${retryAfter} seconds.`
            : json.error || "Too many requests. Please wait a moment and try again.";
        } else if (res.status >= 500) {
          friendlyError = `${json.error || "Unable to publish right now. Your draft has been preserved."}${refSuffix}`;
        }
        notify(friendlyError, "error");
        return;
      }

      try {
        localStorage.removeItem(storageKey);
        if (mode === "create") {
          localStorage.removeItem(`kbg-admin-draft-${currentUserId}-new`);
        }
      } catch {
        // ignore
      }
      setDirty(false);
      notify(
        effectiveStatus === "published"
          ? json.translationQueued
            ? "Article published live! Bilingual edition is translating automatically."
            : "Article published live!"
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
    } catch {
      notify(
        "Unable to publish right now due to a network interruption. Your draft has been preserved.",
        "error"
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitSave();
  }

  const otherLangKey: "en" | "hi" = writingLang === "en" ? "hi" : "en";
  const otherLangMeta = form.translationMeta?.[otherLangKey];
  const otherLangReady = otherLangKey === "hi" ? hiReady : enReady;
  const hasTranslationIssue =
    form.translationJob?.status === "failed" ||
    form.translationJob?.status === "pending-retry" ||
    otherLangMeta?.jobStatus === "failed" ||
    otherLangMeta?.jobStatus === "pending-retry";

  return (
    <form onSubmit={handleFormSubmit} className="space-y-5">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-[var(--admin-card)] px-4 py-3.5 shadow-card">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/articles"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-[var(--admin-card-subtle)] text-text hover:bg-[var(--admin-card)]"
            aria-label="Back to articles"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-heading text-lg font-bold text-text md:text-xl">
              {mode === "create" ? "Create Article" : "Edit Article"}
            </h1>
            <p className="text-xs text-muted">
              {activeWordCount} {writingLang === "hi" ? "शब्द" : "words"} · {activeReadTime}m read
              {autosaveStatus ? ` · ${autosaveStatus}` : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card)]"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Live Preview</span>
          </button>

          {mode === "edit" && form.id && (
            <>
              <button
                type="button"
                onClick={() => setRevisionsOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card)]"
              >
                <History className="h-3.5 w-3.5" />
                <span>Revisions</span>
              </button>
              <button
                type="button"
                disabled={duplicating}
                onClick={() => void handleDuplicateArticle()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card)] disabled:opacity-50"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{duplicating ? "Copying..." : "Duplicate"}</span>
              </button>
            </>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => void submitSave("draft", { reviewRequested: false })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card)] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Draft</span>
          </button>

          {currentUserRole === "author" ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void submitSave("draft", { reviewRequested: true })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-red px-4 py-2 text-xs font-semibold text-on-brand shadow-card hover:opacity-95 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{saving ? "Submitting..." : "Submit for Review"}</span>
            </button>
          ) : form.status === "scheduled" ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void submitSave("scheduled", { reviewRequested: false })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-on-brand shadow-card hover:opacity-95 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{saving ? "Scheduling..." : "Save Schedule"}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => void submitSave("published", { reviewRequested: false })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-on-brand shadow-card hover:opacity-95 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>
                {saving
                  ? "Saving..."
                  : mode === "edit" && initialArticle.status === "published"
                    ? "Save Changes"
                    : "Publish"}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Editorial Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Writing Canvas */}
        <div className="space-y-5 lg:col-span-8">
          <div className="space-y-5 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card">
            {/* Simple Writing Language Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Languages className="h-4 w-4 text-brand-blue" />
                  <span className="text-xs font-bold text-text">Writing Language</span>
                  {otherLangReady && (
                    <span className="rounded-pill bg-[var(--admin-status-green-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--admin-status-green-text)]">
                      {otherLangKey === "hi" ? "हिन्दी" : "EN"}{" "}
                      {otherLangMeta?.source === "auto" ? "Auto-Translated" : "Ready"}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-muted">
                  Write once in English or Hindi — the other edition and SEO are generated
                  automatically when published.
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Writing language"
                className="relative grid grid-cols-2 items-center rounded-xl border border-border bg-[var(--admin-card-subtle)] p-1 text-xs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={writingLang === "en"}
                  onClick={() => handleLanguageSwitch("en")}
                  className={cn(
                    "relative z-10 rounded-lg px-4 py-1.5 font-semibold whitespace-nowrap transition-colors",
                    writingLang === "en" ? "text-text" : "text-muted hover:text-text"
                  )}
                >
                  English
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={writingLang === "hi"}
                  onClick={() => handleLanguageSwitch("hi")}
                  className={cn(
                    "font-devanagari relative z-10 rounded-lg px-4 py-1.5 font-semibold whitespace-nowrap transition-colors",
                    writingLang === "hi" ? "text-text" : "text-muted hover:text-text"
                  )}
                >
                  हिन्दी
                </button>
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/2)] rounded-lg bg-[var(--admin-card)] shadow-xs transition-transform duration-200 motion-reduce:transition-none",
                    writingLang === "en" ? "translate-x-0" : "translate-x-full"
                  )}
                />
              </div>
            </div>

            {/* Honest retry notice ONLY if translation actually failed or rate-limited */}
            {hasTranslationIssue && form.id && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--admin-status-amber-text)]/35 bg-[var(--admin-status-amber-bg)] px-3.5 py-2.5 text-xs"
              >
                <span className="font-medium text-text">
                  Auto-translation did not finish yet:{" "}
                  {form.translationJob?.lastError ||
                    otherLangMeta?.jobError ||
                    "Temporary translation delay."}
                </span>
                <button
                  type="button"
                  disabled={retryingTranslation}
                  onClick={() => void handleRetryAutoTranslation()}
                  className="inline-flex items-center gap-1 rounded-lg bg-brand-blue px-2.5 py-1 text-[11px] font-semibold text-on-brand disabled:opacity-50"
                >
                  <RefreshCw className={cn("h-3 w-3", retryingTranslation && "animate-spin")} />
                  <span>{retryingTranslation ? "Translating..." : "Retry Translation"}</span>
                </button>
              </div>
            )}

            {translationStatus && !translationStatus.configured && (
              <div
                data-testid="translation-not-configured-notice"
                className="rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-[11px] text-muted"
              >
                Auto-translation is currently disabled on server settings. You can still write
                either or both editions manually.
              </div>
            )}

            {/* ENGLISH WRITING SURFACE (always mounted so tab switches never reset text) */}
            <div className={cn("space-y-4", writingLang !== "en" && "hidden")}>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="art-title"
                    className="mb-1.5 block text-xs font-semibold text-text"
                  >
                    Headline *
                  </label>
                  <input
                    id="art-title"
                    value={form.title}
                    onChange={(e) => handleTitleChange(e.target.value, "en")}
                    placeholder="Enter a clear, sharp editorial headline..."
                    className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2.5 font-heading text-base font-bold text-text focus:border-brand-blue focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="art-highlight"
                    className="mb-1.5 block text-xs font-semibold text-text"
                  >
                    Highlight Word (Optional)
                  </label>
                  <input
                    id="art-highlight"
                    value={form.titleHighlight}
                    onChange={(e) => updateField("titleHighlight", e.target.value)}
                    placeholder="e.g. Privacy"
                    className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2.5 text-sm text-text focus:border-brand-blue focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="art-excerpt"
                  className="mb-1.5 block text-xs font-semibold text-text"
                >
                  Summary / Standfirst
                </label>
                <textarea
                  id="art-excerpt"
                  rows={2}
                  value={form.excerpt}
                  onChange={(e) => updateField("excerpt", e.target.value)}
                  placeholder="Two concise sentences summarizing the story..."
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2 text-sm text-text focus:border-brand-blue focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-text">
                  Article Content *
                </label>
                <TiptapEditor
                  lang="en"
                  headline={form.title}
                  value={form.body}
                  currentArticleId={form.id}
                  editorHandleRef={enEditorHandleRef}
                  onChange={(html) => updateField("body", html)}
                  onPickMediaImage={(cb) => setMediaModalCallback(() => cb)}
                />
              </div>
            </div>

            {/* HINDI WRITING SURFACE (always mounted so tab switches never reset text) */}
            <div lang="hi" dir="ltr" className={cn("space-y-4", writingLang !== "hi" && "hidden")}>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="art-title-hi"
                    className="mb-1.5 block text-xs font-semibold text-text"
                  >
                    शीर्षक (Headline) *
                  </label>
                  <input
                    id="art-title-hi"
                    lang="hi"
                    dir="ltr"
                    spellCheck
                    value={form.titleHi}
                    onChange={(e) => handleTitleChange(e.target.value, "hi")}
                    placeholder="हिंदी शीर्षक लिखें..."
                    className="font-devanagari w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2.5 text-base leading-[1.6] font-bold tracking-normal text-text focus:border-brand-blue focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="art-highlight-hi"
                    className="mb-1.5 block text-xs font-semibold text-text"
                  >
                    हाइलाइट शब्द (वैकल्पिक)
                  </label>
                  <input
                    id="art-highlight-hi"
                    lang="hi"
                    dir="ltr"
                    spellCheck
                    value={defaultHiMeta.heroHighlight}
                    onChange={(e) => updateHiMeta("heroHighlight", e.target.value)}
                    placeholder="जैसे: बांग्लादेश"
                    className="font-devanagari w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2.5 text-sm leading-[1.6] tracking-normal text-text focus:border-brand-blue focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="art-excerpt-hi"
                  className="mb-1.5 block text-xs font-semibold text-text"
                >
                  संक्षिप्त विवरण (Summary)
                </label>
                <textarea
                  id="art-excerpt-hi"
                  lang="hi"
                  dir="ltr"
                  spellCheck
                  rows={2}
                  value={form.excerptHi}
                  onChange={(e) => updateField("excerptHi", e.target.value)}
                  placeholder="दो वाक्यों में मुख्य सारांश लिखें..."
                  className="font-devanagari w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2 text-sm leading-[1.65] tracking-normal text-text focus:border-brand-blue focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-text">
                  पूरी रिपोर्ट (Article Content) *
                </label>
                <TiptapEditor
                  lang="hi"
                  headline={form.titleHi || form.title}
                  value={form.bodyHi || ""}
                  currentArticleId={form.id}
                  editorHandleRef={hiEditorHandleRef}
                  onChange={(html) => updateField("bodyHi", html)}
                  onPickMediaImage={(cb) => setMediaModalCallback(() => cb)}
                />
              </div>
            </div>

            {/* Tags Control Directly Below Article Body */}
            <div className="space-y-3 border-t border-border pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="art-tag-search" className="text-xs font-bold text-text">
                  Article Tags
                </label>
                <span className="text-[11px] text-muted">{form.tags.length} selected (max 12)</span>
              </div>

              {form.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5" aria-label="Selected article tags">
                  {form.tags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 rounded-pill bg-brand-blue px-2.5 py-1 text-xs font-semibold text-on-brand"
                    >
                      <span>#{t}</span>
                      <button
                        type="button"
                        aria-label={`Remove tag ${t}`}
                        onClick={() => removeSelectedTag(t)}
                        className="rounded-full p-0.5 hover:bg-black/20"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <input
                    id="art-tag-search"
                    value={tagSearchInput}
                    onChange={(e) => setTagSearchInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTagByName(tagSearchInput);
                      }
                    }}
                    placeholder="Search existing tags or type a new tag and press Enter..."
                    className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] py-2 pr-3 pl-8 text-xs text-text focus:border-brand-blue focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => addTagByName(tagSearchInput)}
                  disabled={!tagSearchInput.trim()}
                  className="inline-flex items-center gap-1 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-semibold text-text hover:border-brand-blue disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Tag</span>
                </button>
              </div>

              {filteredTagSuggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {filteredTagSuggestions.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => addTagByName(t)}
                      className="rounded-pill border border-border bg-[var(--admin-card-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-muted hover:border-brand-blue hover:text-text"
                    >
                      + #{t}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Optional Editorial Extras (collapsed cleanly until needed) */}
            <div className="border-t border-border pt-3">
              <button
                type="button"
                aria-expanded={extrasOpen}
                onClick={() => setExtrasOpen((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-semibold text-muted hover:text-text"
              >
                <span>Optional Extras (Pull Quote &amp; Key Takeaways)</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 transition-transform duration-150",
                    extrasOpen && "rotate-180"
                  )}
                />
              </button>

              {extrasOpen && (
                <div className="mt-4 space-y-4">
                  {writingLang === "en" ? (
                    <>
                      <div>
                        <label
                          htmlFor="art-pullquote"
                          className="mb-1.5 block text-xs font-semibold text-text"
                        >
                          Pull-Quote (Optional)
                        </label>
                        <textarea
                          id="art-pullquote"
                          rows={2}
                          value={form.pullQuote || ""}
                          onChange={(e) => updateField("pullQuote", e.target.value)}
                          placeholder="Memorable quote spotlighted in the article..."
                          className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-text">
                          Key Takeaways (Optional)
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
                    </>
                  ) : (
                    <>
                      <div>
                        <label
                          htmlFor="art-pullquote-hi"
                          className="mb-1.5 block text-xs font-semibold text-text"
                        >
                          प्रमुख उद्धरण (Pull-Quote)
                        </label>
                        <textarea
                          id="art-pullquote-hi"
                          lang="hi"
                          rows={2}
                          value={form.pullQuoteHi || ""}
                          onChange={(e) => updateField("pullQuoteHi", e.target.value)}
                          placeholder="मुख्य उद्धरण..."
                          className="font-devanagari w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2 text-xs leading-relaxed text-text focus:border-brand-blue focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-text">
                          मुख्य बिंदु (Key Takeaways)
                        </label>
                        <div className="flex gap-2">
                          <input
                            lang="hi"
                            value={newKeyPointHi}
                            onChange={(e) => setNewKeyPointHi(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddKeyPointHi();
                              }
                            }}
                            placeholder="मुख्य बिंदु जोड़ें..."
                            className="font-devanagari flex-1 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleAddKeyPointHi}
                            className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add</span>
                          </button>
                        </div>
                        {defaultHiMeta.keyPoints.length > 0 && (
                          <ul className="mt-2 space-y-1.5">
                            {defaultHiMeta.keyPoints.map((pt, idx) => (
                              <li
                                key={`${pt}-${idx}`}
                                lang="hi"
                                className="font-devanagari flex items-center justify-between gap-2 rounded-lg bg-[var(--admin-card-subtle)] px-3 py-1.5 text-xs leading-relaxed text-text"
                              >
                                <span>• {pt}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateHiMeta(
                                      "keyPoints",
                                      defaultHiMeta.keyPoints.filter((_, i) => i !== idx)
                                    )
                                  }
                                  className="font-sans text-muted hover:text-brand-red"
                                >
                                  Remove
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Publishing & Taxonomy Sidebar */}
        <div className="space-y-5 lg:col-span-4">
          {/* Publish & Schedule Card */}
          <div className="space-y-4 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-sm font-bold text-text">Publish &amp; Schedule</h2>
              <span className="rounded-pill bg-[var(--admin-status-blue-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--admin-status-blue-text)]">
                IST
              </span>
            </div>

            {currentUserRole !== "author" ? (
              <>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "published", label: "Publish now" },
                      { id: "draft", label: "Draft" },
                      { id: "scheduled", label: "Schedule" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setForm((prev) => {
                          const clearInheritedScheduleDate =
                            opt.id === "published" &&
                            prev.status === "scheduled" &&
                            Boolean(prev.publishedAt);
                          return {
                            ...prev,
                            status: opt.id,
                            scheduledAt: opt.id === "published" ? "" : prev.scheduledAt,
                            publishedAt: clearInheritedScheduleDate ? "" : prev.publishedAt,
                          };
                        });
                        setDirty(true);
                      }}
                      className={cn(
                        "rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition-colors",
                        form.status === opt.id
                          ? "border-brand-blue bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]"
                          : "border-border bg-[var(--admin-card-subtle)] text-muted hover:text-text"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {mode === "edit" && (
                  <label className="flex items-center justify-between gap-2 text-xs text-muted">
                    <span>Archive article</span>
                    <input
                      type="checkbox"
                      checked={form.status === "archived"}
                      onChange={(e) =>
                        updateField("status", e.target.checked ? "archived" : "draft")
                      }
                      className="h-4 w-4 rounded accent-brand-blue"
                    />
                  </label>
                )}

                {form.status === "scheduled" ? (
                  <div className="space-y-2 rounded-xl border border-[var(--admin-status-purple-text)]/25 bg-[var(--admin-status-purple-bg)]/40 p-3">
                    <label className="block text-xs font-semibold text-text">
                      Go-Live Date &amp; Time (IST) *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        id="art-sched-date"
                        aria-label="Schedule date in IST"
                        type="date"
                        required
                        value={(form.scheduledAt || "").split("T")[0] || ""}
                        onChange={(e) => {
                          const t = (form.scheduledAt || "").split("T")[1] || "09:00";
                          updateField(
                            "scheduledAt",
                            e.target.value ? `${e.target.value}T${t}` : ""
                          );
                        }}
                        className="w-full rounded-xl border border-border bg-[var(--admin-card)] px-2.5 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                      />
                      <input
                        id="art-sched-time"
                        aria-label="Schedule time in IST"
                        type="time"
                        required
                        value={(form.scheduledAt || "").split("T")[1]?.slice(0, 5) || ""}
                        onChange={(e) => {
                          const d =
                            (form.scheduledAt || "").split("T")[0] ||
                            new Date().toISOString().slice(0, 10);
                          updateField(
                            "scheduledAt",
                            e.target.value ? `${d}T${e.target.value}` : ""
                          );
                        }}
                        className="w-full rounded-xl border border-border bg-[var(--admin-card)] px-2.5 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  mode === "edit" &&
                  form.status === "published" && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-text">
                        Published Date &amp; Time (IST)
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          aria-label="Published date in IST"
                          type="date"
                          value={(form.publishedAt || "").split("T")[0] || ""}
                          onChange={(e) => {
                            const t =
                              (form.publishedAt || "").split("T")[1] ||
                              utcToIstDateAndTime(new Date()).time;
                            setPublishedAtTouched(true);
                            updateField(
                              "publishedAt",
                              e.target.value ? `${e.target.value}T${t}` : ""
                            );
                          }}
                          className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-2.5 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                        />
                        <input
                          aria-label="Published time in IST"
                          type="time"
                          value={(form.publishedAt || "").split("T")[1]?.slice(0, 5) || ""}
                          onChange={(e) => {
                            const d =
                              (form.publishedAt || "").split("T")[0] ||
                              utcToIstDateAndTime(new Date()).date;
                            setPublishedAtTouched(true);
                            updateField(
                              "publishedAt",
                              e.target.value ? `${d}T${e.target.value}` : d
                            );
                          }}
                          className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-2.5 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                        />
                      </div>
                    </div>
                  )
                )}
              </>
            ) : (
              <p className="rounded-xl border border-border bg-[var(--admin-card-subtle)] p-3 text-xs text-muted">
                Save as draft anytime, or click <strong>Submit for Review</strong> when ready for an
                editor to publish.
              </p>
            )}

            {canChooseAuthor && (
              <div className="space-y-3 border-t border-border pt-3">
                <div>
                  <label
                    htmlFor="art-author"
                    className="mb-1 block text-xs font-semibold text-text"
                  >
                    Lead Author
                  </label>
                  <select
                    id="art-author"
                    value={form.authorId}
                    onChange={(e) => updateField("authorId", e.target.value)}
                    className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-medium text-text focus:border-brand-blue focus:outline-none"
                  >
                    {uniqueAuthors.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.displayName}
                      </option>
                    ))}
                  </select>
                </div>

                {uniqueAuthors.length > 1 && (
                  <div>
                    <span className="mb-1 block text-xs font-semibold text-text">
                      Co-Authors (Optional)
                    </span>
                    <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                      {uniqueAuthors
                        .filter((a) => a.id !== form.authorId)
                        .map((a) => {
                          const active = (form.coAuthorIds ?? []).includes(a.id);
                          return (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => {
                                const cur = form.coAuthorIds ?? [];
                                updateField(
                                  "coAuthorIds",
                                  active
                                    ? cur.filter((id) => id !== a.id)
                                    : [...cur, a.id].slice(0, 5)
                                );
                              }}
                              className={cn(
                                "rounded-pill px-2.5 py-0.5 text-[11px] font-semibold",
                                active
                                  ? "bg-brand-blue text-on-brand"
                                  : "bg-[var(--admin-card-subtle)] text-muted hover:text-text"
                              )}
                            >
                              {a.displayName}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {currentUserRole !== "author" && (
              <div className="space-y-2.5 border-t border-border pt-3">
                <label className="flex items-center justify-between gap-2 text-xs font-semibold text-text">
                  <span>Pin to Homepage Hero</span>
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
                  <div className="space-y-1.5 rounded-xl bg-[var(--admin-card-subtle)] px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="feat-order" className="text-xs text-muted">
                        Hero Slot (1–{maxFeatured})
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
                    <p className="text-[11px] text-muted">
                      Up to {maxFeatured} pinned stories can appear in the Homepage Hero
                      simultaneously.
                    </p>
                  </div>
                )}
              </div>
            )}

            <label className="flex items-center justify-between gap-2 text-xs font-semibold text-text">
              <span>Allow Reader Reactions</span>
              <input
                type="checkbox"
                checked={form.allowComments ?? true}
                onChange={(e) => updateField("allowComments", e.target.checked)}
                className="h-4 w-4 rounded accent-brand-blue"
              />
            </label>
          </div>

          {/* Category & Subcategory Card */}
          <div className="space-y-3.5 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card">
            <h2 className="font-heading text-sm font-bold text-text">Category</h2>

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
                  Subcategory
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
          </div>

          {/* Cover Image & Focal Point Picker */}
          <div
            data-testid="hero-image-panel"
            className="space-y-3.5 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card"
          >
            <h2 className="font-heading text-sm font-bold text-text">Cover Image *</h2>

            {form.heroImage.src ? (
              <div>
                <p className="mb-1.5 text-[11px] text-muted">
                  Click image to set focal point ({form.heroImage.focalPoint.x}%,{" "}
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
                    alt={deriveImageAltText({
                      caption: form.heroImage.caption,
                      headline: form.title || form.titleHi,
                      fallback: "Cover preview",
                    })}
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
            ) : (
              <div className="flex aspect-video w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-border bg-[var(--admin-card-subtle)] p-4 text-center text-xs text-muted">
                <ImageIcon className="h-6 w-6 opacity-60" />
                <span>Upload or choose a cover photo</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand-blue px-3 py-2 text-xs font-semibold text-on-brand">
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {uploadingHero
                    ? heroUploadStage === "optimizing"
                      ? "Optimizing..."
                      : `Uploading ${heroUploadPercent ?? 0}%...`
                    : form.heroImage.src
                      ? "Replace"
                      : "Upload"}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif,.heic,.heif"
                  onChange={handleHeroFileUpload}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  setMediaModalCallback(() => (url: string) => {
                    setHeroUploadError("");
                    setFailedHeroFile(null);
                    setForm((prev) => ({
                      ...prev,
                      heroImage: {
                        ...prev.heroImage,
                        src: url,
                        alt: deriveImageAltText({
                          caption: prev.heroImage.caption,
                          headline: prev.title || prev.titleHi,
                          fallback: "Editorial photograph",
                        }),
                        credit: "",
                      },
                    }));
                    setDirty(true);
                  })
                }
                className="rounded-xl border border-border px-3 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
              >
                Media Library
              </button>
              {form.heroImage.src && (
                <button
                  type="button"
                  onClick={() => {
                    setHeroUploadError("");
                    setFailedHeroFile(null);
                    setForm((prev) => ({
                      ...prev,
                      heroImage: { ...prev.heroImage, src: "" },
                    }));
                    setDirty(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-brand-red/30 px-2.5 py-2 text-xs font-semibold text-brand-red hover:bg-[var(--admin-status-red-bg)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            {uploadingHero && heroUploadPercent !== null && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                <div
                  className="h-full bg-brand-blue transition-[width] duration-150"
                  style={{ width: `${heroUploadPercent}%` }}
                />
              </div>
            )}

            {heroUploadError && (
              <div
                role="alert"
                className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-brand-red/40 bg-[var(--admin-status-red-bg)] px-3 py-2 text-xs text-[var(--admin-status-red-text)]"
              >
                <span>{heroUploadError}</span>
                <div className="flex items-center gap-2">
                  {failedHeroFile && (
                    <button
                      type="button"
                      onClick={() => void uploadHeroFile(failedHeroFile)}
                      className="rounded-md bg-brand-red px-2 py-0.5 text-[11px] font-bold text-on-brand"
                    >
                      Retry
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setHeroUploadError("");
                      setFailedHeroFile(null);
                    }}
                    className="shrink-0 font-bold underline"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            <div>
              <span className="mb-1.5 block text-xs font-medium text-muted">Cover Style</span>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-[var(--admin-card-subtle)] p-1">
                {(
                  [
                    { value: "photo", label: "Photo (Full-bleed)" },
                    { value: "graphic", label: "Graphic (Right 60%)" },
                  ] as const
                ).map((opt) => {
                  const active = (form.heroImageStyle ?? "photo") === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateField("heroImageStyle", opt.value)}
                      className={cn(
                        "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors",
                        active ? "bg-brand-blue text-on-brand" : "text-muted hover:text-text"
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="art-hero-caption"
                className="mb-1 block text-xs font-medium text-muted"
              >
                {writingLang === "hi" ? "फ़ोटो कैप्शन (वैकल्पिक)" : "Photo Caption (Optional)"}
              </label>
              <input
                id="art-hero-caption"
                lang={writingLang}
                value={writingLang === "hi" ? defaultHiMeta.coverCaption : form.heroImage.caption}
                onChange={(e) => {
                  const val = e.target.value;
                  if (writingLang === "hi") {
                    updateHiMeta("coverCaption", val);
                  } else {
                    updateField("heroImage", { ...form.heroImage, caption: val, credit: "" });
                  }
                }}
                placeholder={
                  writingLang === "hi" ? "फ़ोटो कैप्शन या क्रेडिट..." : "Photo caption or credit..."
                }
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
              />
            </div>
          </div>

          {/* Optional Internal Link Suggestions */}
          <InternalLinksPanel
            currentArticleId={form.id}
            category={form.category}
            tags={form.tags}
            bodyHtml={writingLang === "hi" ? form.bodyHi || "" : form.body}
            activeLang={writingLang}
            onInsertLink={(payload) => {
              const handle =
                writingLang === "hi" ? hiEditorHandleRef.current : enEditorHandleRef.current;
              if (handle) {
                handle.insertInternalLink(payload);
                notify("Internal link inserted into article.", "success");
              }
            }}
            onInsertAlsoRead={(payload) => {
              const handle =
                writingLang === "hi" ? hiEditorHandleRef.current : enEditorHandleRef.current;
              if (handle) {
                handle.insertAlsoRead(payload);
                notify("Also Read block inserted into article.", "success");
              }
            }}
          />

          {/* Optional Advanced SEO Panel (Auto SEO remains default) */}
          <AdvancedSeoPanel
            mode={mode}
            articleStatus={form.status}
            currentUserRole={currentUserRole}
            activeLang={writingLang}
            headlineEn={form.title}
            headlineHi={form.titleHi}
            excerptEn={form.excerpt}
            excerptHi={form.excerptHi}
            bodyEn={form.body}
            bodyHi={form.bodyHi || ""}
            slug={form.slug}
            category={form.category}
            tags={form.tags}
            readTimeMinutes={
              writingLang === "hi"
                ? computeReadTimeMinutes(form.bodyHi || "", "hi")
                : computeReadTimeMinutes(form.body || "", "en")
            }
            heroImageSrc={form.heroImage.src}
            heroImageAltEn={form.heroImage.alt}
            heroImageAltHi={defaultHiMeta.coverAlt}
            seoEn={form.seo}
            seoHi={defaultHiMeta}
            onChangeSlug={(nextSlug) => {
              setSlugLocked(true);
              updateField("slug", nextSlug);
            }}
            onChangeHeroAlt={(targetLang, val) => {
              if (targetLang === "hi") {
                updateHiMeta("coverAlt", val);
              } else {
                setForm((prev) => ({ ...prev, heroImage: { ...prev.heroImage, alt: val } }));
                setDirty(true);
              }
            }}
            onChangeSeoEn={(patch) => updateField("seo", { ...form.seo, ...patch })}
            onChangeSeoHi={(patch) => {
              setForm((prev) => ({
                ...prev,
                translationsHi: {
                  heroHighlight: prev.translationsHi?.heroHighlight ?? "",
                  keyPoints: prev.translationsHi?.keyPoints ?? [],
                  coverAlt: prev.translationsHi?.coverAlt ?? "",
                  coverCaption: prev.translationsHi?.coverCaption ?? "",
                  seoTitle: prev.translationsHi?.seoTitle ?? "",
                  seoDescription: prev.translationsHi?.seoDescription ?? "",
                  ...(prev.translationsHi ?? {}),
                  ...patch,
                },
              }));
              setDirty(true);
            }}
          />

          {/* Super Admin ONLY Collapsed Advanced Overrides */}
          {currentUserRole === "super_admin" && (
            <div className="rounded-2xl border border-border bg-[var(--admin-card)] p-4 shadow-card">
              <button
                type="button"
                aria-expanded={advancedAdminOpen}
                onClick={() => setAdvancedAdminOpen((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-semibold text-muted hover:text-text"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Settings2 className="h-3.5 w-3.5" />
                  <span>Advanced Admin Overrides</span>
                </span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 transition-transform duration-150",
                    advancedAdminOpen && "rotate-180"
                  )}
                />
              </button>

              {advancedAdminOpen && (
                <div className="mt-3.5 space-y-3 border-t border-border pt-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label htmlFor="art-slug" className="text-[11px] font-semibold text-text">
                        URL Slug Override
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setSlugLocked(false);
                          updateField("slug", slugifyEditorialHeadline(form.title, form.titleHi));
                        }}
                        className="text-[11px] font-semibold text-brand-blue hover:underline"
                      >
                        Auto-generate
                      </button>
                    </div>
                    <input
                      id="art-slug"
                      value={form.slug}
                      onChange={(e) => {
                        setSlugLocked(true);
                        updateField("slug", e.target.value.toLowerCase());
                      }}
                      placeholder="auto-generated-from-headline"
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 font-mono text-xs text-text"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="art-seo-title"
                      className="mb-1 block text-[11px] font-semibold text-text"
                    >
                      SEO Title Override
                    </label>
                    <input
                      id="art-seo-title"
                      value={form.seo.title}
                      onChange={(e) => updateField("seo", { ...form.seo, title: e.target.value })}
                      placeholder="Auto-generated from headline"
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="art-seo-desc"
                      className="mb-1 block text-[11px] font-semibold text-text"
                    >
                      SEO Description Override
                    </label>
                    <textarea
                      id="art-seo-desc"
                      rows={2}
                      value={form.seo.description}
                      onChange={(e) =>
                        updateField("seo", { ...form.seo, description: e.target.value })
                      }
                      placeholder="Auto-generated from summary"
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="art-canonical"
                      className="mb-1 block text-[11px] font-semibold text-text"
                    >
                      Canonical URL Override
                    </label>
                    <input
                      id="art-canonical"
                      type="url"
                      value={form.seo.canonicalUrl || ""}
                      onChange={(e) =>
                        updateField("seo", { ...form.seo, canonicalUrl: e.target.value })
                      }
                      placeholder="https://..."
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                    />
                  </div>
                  {hasTranslationIssue && (
                    <div className="flex items-center gap-1.5 text-[11px] text-brand-red">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>Translation retry available above.</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <MediaPickerModal
        open={Boolean(mediaModalCallback)}
        onClose={() => setMediaModalCallback(null)}
        onSelect={(url, alt) => {
          mediaModalCallback?.(url, alt);
        }}
      />

      {previewOpen && (
        <LivePreviewModal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          initialLocale={writingLang}
          draft={{
            id: form.id,
            slug: form.slug || "draft-preview",
            title: form.title,
            titleHi: form.titleHi,
            titleHighlight: form.titleHighlight,
            excerpt: form.excerpt,
            excerptHi: form.excerptHi,
            body: form.body,
            bodyHi: form.bodyHi,
            keyPoints: form.keyPoints,
            pullQuote: form.pullQuote,
            pullQuoteHi: form.pullQuoteHi,
            translationsHi: defaultHiMeta,
            language: form.language,
            displayMode: "toggle",
            category: form.category,
            tag: form.tag,
            tags: form.tags,
            authorId: form.authorId,
            heroImage: form.heroImage,
            status: form.status,
            readTimeMinutes: activeReadTime,
          }}
        />
      )}

      <RevisionHistoryModal
        articleId={form.id}
        open={revisionsOpen}
        onClose={() => setRevisionsOpen(false)}
        onRestore={(restored) => {
          setForm((prev) => ({
            ...prev,
            title: restored.title,
            excerpt: restored.excerpt,
            body: restored.body,
            titleHi: restored.titleHi ?? prev.titleHi,
            excerptHi: restored.excerptHi ?? prev.excerptHi,
            bodyHi: restored.bodyHi,
            pullQuoteHi: restored.translationsHi?.pullQuote ?? prev.pullQuoteHi,
            translationsHi: restored.translationsHi
              ? {
                  heroHighlight: restored.translationsHi.heroHighlight ?? "",
                  keyPoints: restored.translationsHi.keyPoints ?? [],
                  coverAlt: restored.translationsHi.coverAlt ?? "",
                  coverCaption: restored.translationsHi.coverCaption ?? "",
                  seoTitle: restored.translationsHi.seoTitle ?? "",
                  seoDescription: restored.translationsHi.seoDescription ?? "",
                }
              : prev.translationsHi,
          }));
          setDirty(false);
          notify("Revision restored cleanly.", "success");
          router.refresh();
        }}
      />
    </form>
  );
}
