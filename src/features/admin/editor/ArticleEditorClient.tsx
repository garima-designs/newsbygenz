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
  CheckCircle2,
  ChevronDown,
  Circle,
  Copy,
  Eye,
  HelpCircle,
  History,
  ImageIcon,
  Languages,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type { TranslationProviderStatus } from "@/server/services/translation/types";
import {
  computeReadTimeMinutes,
  deriveImageAltText,
  istDateTimeToUtcIso,
  slugify,
  stripHtmlToText,
  utcToIstDateAndTime,
} from "@/lib/editorial";
import { cn } from "@/lib/utils";
import { useAdminFeedback } from "../components/AdminToast";
import { LivePreviewModal, RevisionHistoryModal } from "./EditorWorkflowModals";
import { MediaPickerModal } from "./MediaPickerModal";
import { TiptapEditor } from "./TiptapEditor";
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
    ogImage?: string;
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
  relatedCandidates = [],
  translationStatus: initialTranslationStatus,
  globalAutoTranslate = true,
}: {
  mode: "create" | "edit";
  initialArticle: EditorInitialArticle;
  categories: EditorCategoryOption[];
  authors: EditorAuthorOption[];
  availableTags: string[];
  canChooseAuthor: boolean;
  maxFeatured: number;
  currentUserRole?: "super_admin" | "editor" | "author";
  relatedCandidates?: EditorRelatedCandidate[];
  translationStatus?: TranslationProviderStatus;
  globalAutoTranslate?: boolean;
}) {
  const router = useRouter();
  const { notify } = useAdminFeedback();

  const [form, setForm] = useState<EditorInitialArticle>(initialArticle);
  const [slugLocked, setSlugLocked] = useState(mode === "edit");
  const [tagsPool, setTagsPool] = useState<string[]>(availableTags);
  const [newTagInput, setNewTagInput] = useState("");
  const [newKeyPoint, setNewKeyPoint] = useState("");
  const [newKeyPointHi, setNewKeyPointHi] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [heroUploadStage, setHeroUploadStage] = useState<"optimizing" | "uploading" | null>(null);
  const [heroUploadPercent, setHeroUploadPercent] = useState<number | null>(null);
  const [heroUploadError, setHeroUploadError] = useState("");
  const [failedHeroFile, setFailedHeroFile] = useState<File | null>(null);
  const [advancedImagesOpen, setAdvancedImagesOpen] = useState(false);
  const [uploadingOverride, setUploadingOverride] = useState<"card" | "og" | null>(null);
  const [overrideError, setOverrideError] = useState("");
  const [failedOverrideUpload, setFailedOverrideUpload] = useState<{
    target: "card" | "og";
    file: File;
  } | null>(null);
  const [autosaveStatus, setAutosaveStatus] = useState("");
  const [mediaModalCallback, setMediaModalCallback] = useState<
    ((url: string, alt: string) => void) | null
  >(null);
  const [editorLangTab, setEditorLangTab] = useState<"en" | "hi" | "stacked">("en");
  const [showBilingualHelp, setShowBilingualHelp] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [publishedAtTouched, setPublishedAtTouched] = useState(false);
  const [translationBusy, setTranslationBusy] = useState(false);
  const [translationStatus, setTranslationStatus] = useState<TranslationProviderStatus | undefined>(
    initialTranslationStatus
  );
  const [confirmTranslationAction, setConfirmTranslationAction] = useState<{
    action: "translate" | "retry" | "retranslate" | "revert";
    sourceLang: "en" | "hi";
    targetLang: "en" | "hi";
    targetIsManual: boolean;
  } | null>(null);
  const [manualOverwriteChecked, setManualOverwriteChecked] = useState(false);

  const savingRef = useRef(false);
  const autosaveInFlightRef = useRef(false);
  const autosaveAbortRef = useRef<AbortController | null>(null);

  const defaultHiMeta: EditorHindiTranslation = {
    heroHighlight: "",
    keyPoints: [],
    coverAlt: "",
    coverCaption: "",
    seoTitle: "",
    seoDescription: "",
    ...(form.translationsHi ?? {}),
  };

  const storageKey = `kbg-admin-draft-${initialArticle.id || "new"}`;

  function buildSavePayload(
    effectiveStatus: EditorInitialArticle["status"],
    reviewRequestedFlag: boolean,
    scheduledUtcIso: string | null,
    publishedUtcIso?: string,
    isAutosaveFlag = false
  ) {
    const effectiveSlug =
      form.slug.trim() || slugify(form.title) || `story-${Date.now().toString(36)}`;
    const enDerivedAlt = deriveImageAltText({
      caption: form.heroImage.caption,
      headline: form.title.trim() || form.titleHi.trim(),
      fallback: "Khabar By GenZ article cover",
    });
    const hiDerivedAlt = deriveImageAltText({
      caption: defaultHiMeta.coverCaption,
      headline: form.titleHi.trim() || form.title.trim(),
      fallback: enDerivedAlt,
    });
    return {
      ...form,
      slug: effectiveSlug,
      displayMode: form.displayMode ?? "toggle",
      autoTranslate: form.autoTranslate ?? null,
      isAutosave: isAutosaveFlag,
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
        },
      },
      status: effectiveStatus,
      reviewRequested: reviewRequestedFlag,
      scheduledAt: effectiveStatus === "scheduled" ? scheduledUtcIso : null,
      publishedAt: publishedUtcIso || undefined,
      readTimeMinutes:
        typeof form.readTimeMinutes === "number" && form.readTimeMinutes > 0
          ? form.readTimeMinutes
          : undefined,
      thumbnail: form.thumbnailSrc?.trim()
        ? {
            src: form.thumbnailSrc.trim(),
            alt: enDerivedAlt,
          }
        : undefined,
      featuredOrder: form.isFeatured ? Math.max(1, form.featuredOrder || 1) : 0,
    };
  }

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

  // Autosave draft periodically (localStorage + single-flight debounced server draft sync)
  useEffect(() => {
    if (!dirty) return;
    const localTimer = setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(form));
        setAutosaveStatus(`Draft cached at ${new Date().toLocaleTimeString()}`);
      } catch {
        // Ignore quota errors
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
              setAutosaveStatus(`Autosaved at ${new Date().toLocaleTimeString()}`);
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
  const enChecks = {
    title: form.title.trim().length >= 5,
    standfirst: form.excerpt.trim().length >= 5,
    body: enPlain.length >= 5,
  };
  const enHasAny = Boolean(form.title.trim()) || Boolean(form.excerpt.trim()) || enWordCount > 0;
  const enStatus: "Empty" | "Draft" | "Ready" = !enHasAny
    ? "Empty"
    : enChecks.title && enChecks.standfirst && enChecks.body
      ? "Ready"
      : "Draft";

  const hiPlain = stripHtmlToText(form.bodyHi || "");
  const hiWordCount = hiPlain ? hiPlain.split(/\s+/).filter(Boolean).length : 0;
  const hiReadTime = computeReadTimeMinutes(form.bodyHi || "", "hi");
  const hiChecks = {
    title: (form.titleHi || "").trim().length >= 3,
    standfirst: (form.excerptHi || "").trim().length >= 5,
    body: hiPlain.length >= 5,
  };
  const hiHasAny =
    Boolean((form.titleHi || "").trim()) ||
    Boolean((form.excerptHi || "").trim()) ||
    hiWordCount > 0;
  const hiStatus: "Empty" | "Draft" | "Ready" = !hiHasAny
    ? "Empty"
    : hiChecks.title && hiChecks.standfirst && hiChecks.body
      ? "Ready"
      : "Draft";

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

  const activePlain = editorLangTab === "hi" ? hiPlain : enPlain;
  const charCount = activePlain.length;
  const readingTime =
    form.language === "hi" && hiWordCount > 0
      ? hiReadTime
      : enWordCount > 0
        ? enReadTime
        : hiReadTime;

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
      notify("Hero image uploaded and saved to Media Library.", "success");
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

  async function uploadOverrideFile(target: "card" | "og", file: File) {
    setUploadingOverride(target);
    setOverrideError("");
    setFailedOverrideUpload(null);
    const fallbackHeadline = form.title || form.titleHi || "Editorial photograph";
    try {
      const data = await uploadImageFileWithProgress(
        file,
        deriveImageAltText({ headline: fallbackHeadline }),
        undefined,
        { kind: target === "og" ? "cover" : "general" }
      );
      setOverrideError("");
      setFailedOverrideUpload(null);
      if (target === "card") {
        updateField("thumbnailSrc", data.url);
      } else {
        updateField("seo", { ...form.seo, ogImage: data.url });
      }
      notify("Override image uploaded and saved to Media Library.", "success");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Override image upload failed.";
      setOverrideError(message);
      setFailedOverrideUpload({ target, file });
      notify(message, "error");
    } finally {
      setUploadingOverride(null);
    }
  }

  async function handleHeroFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await uploadHeroFile(file);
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

  function handleAddKeyPointHi() {
    const clean = newKeyPointHi.trim();
    if (!clean) return;
    updateHiMeta("keyPoints", [...defaultHiMeta.keyPoints, clean].slice(0, 6));
    setNewKeyPointHi("");
  }

  async function executeTranslationAction(params: {
    action: "translate" | "retry" | "retranslate" | "revert" | "review";
    sourceLang?: "en" | "hi";
    targetLang: "en" | "hi";
    confirmOverwriteManual?: boolean;
  }) {
    if (!form.id) {
      notify("Save or publish the article first to run translation.", "error");
      return;
    }
    setTranslationBusy(true);
    try {
      const res = await fetch(`/api/admin/articles/${form.id}/translate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(params),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        requiresManualConfirm?: boolean;
        translationStatus?: TranslationProviderStatus;
        translations?: {
          en?: EditorTranslationLangMeta & Record<string, unknown>;
          hi?: EditorTranslationLangMeta & Record<string, unknown>;
        };
        translationJob?: EditorInitialArticle["translationJob"];
        article?: {
          title?: string;
          titleHighlight?: string;
          excerpt?: string;
          body?: string;
          keyPoints?: string[];
          pullQuote?: string;
          titleHi?: string;
          titleHighlightHi?: string;
          excerptHi?: string;
          bodyHi?: string;
          pullQuoteHi?: string;
          heroImage?: { caption?: string; alt?: string };
          seo?: { title?: string; description?: string };
          translations?: {
            en?: EditorTranslationLangMeta & Record<string, unknown>;
            hi?: EditorTranslationLangMeta & Record<string, unknown>;
          };
          translationJob?: EditorInitialArticle["translationJob"];
        };
      };

      if (json.translationStatus) {
        setTranslationStatus(json.translationStatus);
      }
      if (res.status === 409 && json.requiresManualConfirm && params.action !== "review") {
        setConfirmTranslationAction({
          action: params.action,
          sourceLang: params.sourceLang ?? (params.targetLang === "en" ? "hi" : "en"),
          targetLang: params.targetLang,
          targetIsManual: true,
        });
        setManualOverwriteChecked(false);
        return;
      }
      if (!res.ok) {
        if (json.translationJob || json.translations) {
          setForm((prev) => ({
            ...prev,
            translationJob: json.translationJob ?? prev.translationJob,
            translationMeta: {
              en: json.translations?.en ?? prev.translationMeta?.en,
              hi: json.translations?.hi ?? prev.translationMeta?.hi,
            },
          }));
        }
        notify(json.error || "Translation failed.", "error");
        return;
      }

      if (params.action === "review") {
        setForm((prev) => ({
          ...prev,
          translationMeta: {
            ...prev.translationMeta,
            [params.targetLang]: {
              ...(prev.translationMeta?.[params.targetLang] ?? {}),
              reviewed: true,
            },
          },
        }));
        notify(
          `${params.targetLang === "hi" ? "Hindi" : "English"} translation marked as reviewed.`,
          "success"
        );
        router.refresh();
        return;
      }

      if (json.article) {
        const a = json.article;
        const hiMeta = a.translations?.hi as
          | (EditorTranslationLangMeta & {
              heroHighlight?: string;
              keyPoints?: string[];
              coverAlt?: string;
              coverCaption?: string;
              seoTitle?: string;
              seoDescription?: string;
            })
          | undefined;
        setForm((prev) => ({
          ...prev,
          title: params.targetLang === "en" && a.title ? a.title : prev.title,
          titleHighlight:
            params.targetLang === "en" && a.titleHighlight !== undefined
              ? a.titleHighlight
              : prev.titleHighlight,
          excerpt: params.targetLang === "en" && a.excerpt !== undefined ? a.excerpt : prev.excerpt,
          body: params.targetLang === "en" && a.body !== undefined ? a.body : prev.body,
          keyPoints: params.targetLang === "en" && a.keyPoints ? a.keyPoints : prev.keyPoints,
          pullQuote:
            params.targetLang === "en" && a.pullQuote !== undefined ? a.pullQuote : prev.pullQuote,
          heroImage:
            params.targetLang === "en" && a.heroImage
              ? {
                  ...prev.heroImage,
                  caption: a.heroImage.caption ?? prev.heroImage.caption,
                  alt: a.heroImage.alt ?? prev.heroImage.alt,
                }
              : prev.heroImage,
          seo:
            params.targetLang === "en" && a.seo
              ? {
                  ...prev.seo,
                  title: a.seo.title ?? prev.seo.title,
                  description: a.seo.description ?? prev.seo.description,
                }
              : prev.seo,
          titleHi: params.targetLang === "hi" && a.titleHi !== undefined ? a.titleHi : prev.titleHi,
          excerptHi:
            params.targetLang === "hi" && a.excerptHi !== undefined ? a.excerptHi : prev.excerptHi,
          bodyHi: params.targetLang === "hi" && a.bodyHi !== undefined ? a.bodyHi : prev.bodyHi,
          pullQuoteHi:
            params.targetLang === "hi" && a.pullQuoteHi !== undefined
              ? a.pullQuoteHi
              : prev.pullQuoteHi,
          translationsHi:
            params.targetLang === "hi" && hiMeta
              ? {
                  heroHighlight: hiMeta.heroHighlight ?? prev.translationsHi?.heroHighlight ?? "",
                  keyPoints: hiMeta.keyPoints ?? prev.translationsHi?.keyPoints ?? [],
                  coverAlt: hiMeta.coverAlt ?? prev.translationsHi?.coverAlt ?? "",
                  coverCaption: hiMeta.coverCaption ?? prev.translationsHi?.coverCaption ?? "",
                  seoTitle: hiMeta.seoTitle ?? prev.translationsHi?.seoTitle ?? "",
                  seoDescription:
                    hiMeta.seoDescription ?? prev.translationsHi?.seoDescription ?? "",
                }
              : prev.translationsHi,
          translationJob: a.translationJob ?? prev.translationJob,
          translationMeta: {
            en: a.translations?.en ?? prev.translationMeta?.en,
            hi: a.translations?.hi ?? prev.translationMeta?.hi,
          },
        }));
      }
      setConfirmTranslationAction(null);
      setManualOverwriteChecked(false);
      notify(
        `${params.targetLang === "hi" ? "Hindi" : "English"} translation updated cleanly.`,
        "success"
      );
      router.refresh();
    } finally {
      setTranslationBusy(false);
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

    const hasEn = form.title.trim().length >= 5 && stripHtmlToText(form.body || "").length >= 5;
    const hasHi =
      (form.titleHi || "").trim().length >= 3 && stripHtmlToText(form.bodyHi || "").length >= 5;
    if (!hasEn && !hasHi) {
      notify(
        "Enter at least one complete edition: English (headline + body) or Hindi (शीर्षक + रिपोर्ट).",
        "error"
      );
      return;
    }

    let effectiveStatus = overrideStatus ?? form.status;
    if (effectiveStatus === "published" || effectiveStatus === "scheduled") {
      if (enStatus !== "Ready" && hiStatus !== "Ready") {
        notify(
          "Publishing needs at least one ready language (Title, Standfirst, and Body completed).",
          "error"
        );
        return;
      }
      if (uploadingHero) {
        notify("Wait for the cover image upload to finish before publishing.", "error");
        return;
      }
      if (heroUploadError) {
        notify(
          `Cover image upload failed (${heroUploadError}). Retry upload or clear the error before publishing.`,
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
        notify("Select a future date and time in IST to schedule.", "error");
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
      savingRef.current = false;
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
              EN: {enWordCount} words · {enReadTime}m | HI: {hiWordCount} words · {hiReadTime}m
              {editorLangTab === "hi" ? ` · ${charCount} chars` : ""}
              {autosaveStatus ? ` · ${autosaveStatus}` : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Live Preview</span>
          </button>
          {mode === "edit" && form.id && (
            <>
              <button
                type="button"
                onClick={() => setRevisionsOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
              >
                <History className="h-3.5 w-3.5" />
                <span>Revisions</span>
              </button>
              <button
                type="button"
                disabled={duplicating}
                onClick={() => void handleDuplicateArticle()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)] disabled:opacity-50"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{duplicating ? "Copying..." : "Duplicate"}</span>
              </button>
            </>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => submitSave("draft", { reviewRequested: false })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-[var(--admin-card)] px-3.5 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Draft</span>
          </button>
          {currentUserRole === "author" ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => submitSave("draft", { reviewRequested: true })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-red px-4 py-2 text-xs font-semibold text-on-brand shadow-card hover:opacity-95 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{saving ? "Submitting..." : "Submit for Review"}</span>
            </button>
          ) : form.status === "scheduled" ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => submitSave("scheduled", { reviewRequested: false })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-on-brand shadow-card hover:opacity-95 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{saving ? "Scheduling..." : "Save Schedule"}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => submitSave("published", { reviewRequested: false })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-on-brand shadow-card hover:opacity-95 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{saving ? "Saving..." : "Publish"}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Editorial Column (expands full width in side-by-side Stacked EN+HI view) */}
        <div
          className={cn(
            "space-y-5",
            editorLangTab === "stacked" ? "lg:col-span-12" : "lg:col-span-8"
          )}
        >
          <div className="space-y-4 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card">
            {/* Bilingual Language Switcher: English | Hindi | Stacked */}
            <div className="space-y-3 border-b border-border pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-text">
                    <Languages className="h-4 w-4 text-brand-blue" />
                    Bilingual Editions
                  </span>
                  <button
                    type="button"
                    aria-expanded={showBilingualHelp}
                    onClick={() => setShowBilingualHelp((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-pill border border-border bg-[var(--admin-card-subtle)] px-2 py-0.5 text-[11px] font-semibold text-muted hover:border-brand-blue hover:text-text"
                  >
                    <HelpCircle className="h-3 w-3 text-brand-blue" />
                    <span>How does this work?</span>
                  </button>
                  {(["en", "hi"] as const).map((langKey) => {
                    const meta = form.translationMeta?.[langKey];
                    const readyState = langKey === "en" ? enStatus : hiStatus;
                    const isPending =
                      meta?.jobStatus === "pending" ||
                      (form.translationJob?.status === "pending" &&
                        form.translationJob?.targetLang === langKey);
                    const isPendingRetry =
                      meta?.jobStatus === "pending-retry" ||
                      (form.translationJob?.status === "pending-retry" &&
                        form.translationJob?.targetLang === langKey);
                    const isFailed =
                      meta?.jobStatus === "failed" ||
                      (form.translationJob?.status === "failed" &&
                        form.translationJob?.targetLang === langKey);
                    const label = isPending
                      ? "Pending"
                      : isPendingRetry
                        ? "Pending Retry"
                        : isFailed
                          ? "Failed"
                          : readyState === "Empty"
                            ? "Empty"
                            : meta?.source === "auto"
                              ? meta.reviewed
                                ? "Auto · Reviewed"
                                : `Auto${meta.translatedAt ? ` · ${new Date(meta.translatedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })}` : ""}`
                              : meta?.edited
                                ? "Manual · Edited"
                                : "Manual";
                    const toneClass = isPending
                      ? "bg-[var(--admin-status-amber-bg)] text-[var(--admin-status-amber-text)] animate-pulse"
                      : isPendingRetry
                        ? "bg-[var(--admin-status-amber-bg)] text-[var(--admin-status-amber-text)]"
                        : isFailed
                          ? "bg-brand-red/15 text-brand-red"
                          : readyState === "Empty"
                            ? "bg-[var(--admin-card-subtle)] text-muted"
                            : meta?.source === "auto"
                              ? "bg-brand-blue/15 text-brand-blue"
                              : "bg-[var(--admin-status-green-bg)] text-[var(--admin-status-green-text)]";
                    return (
                      <span
                        key={langKey}
                        data-testid={`lang-badge-${langKey}`}
                        className={cn(
                          "rounded-pill px-2 py-0.5 text-[10px] font-bold uppercase",
                          toneClass
                        )}
                      >
                        {langKey.toUpperCase()}: {label}
                      </span>
                    );
                  })}

                  {showBilingualHelp && (
                    <div
                      role="region"
                      aria-label="How bilingual writing modes work"
                      className="absolute top-7 left-0 z-30 w-80 max-w-[90vw] rounded-2xl border border-border bg-[var(--admin-card)] p-4 text-xs shadow-xl"
                    >
                      <p className="font-heading font-bold text-text">
                        Bilingual &amp; Auto-Translation Workflow
                      </p>
                      <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-muted">
                        <li>
                          <strong className="text-text">Write in one language:</strong> Complete
                          either English or Hindi. Publishing automatically translates the missing
                          or <code className="font-mono">auto</code> edition in the background.
                        </li>
                        <li>
                          <strong className="text-text">Manual always wins:</strong> Editing an
                          auto-translated version marks it <code className="font-mono">Manual</code>{" "}
                          and protects it from overwrites.
                        </li>
                        <li>
                          <strong className="text-text">Stacked (EN + HI):</strong> Side-by-side
                          comparison of source and translation on desktop screens.
                        </li>
                      </ul>
                    </div>
                  )}
                </div>

                <div
                  role="tablist"
                  aria-label="Article language tabs"
                  className="relative grid grid-cols-3 items-center rounded-xl border border-border bg-[var(--admin-card-subtle)] p-1 text-xs"
                >
                  <button
                    type="button"
                    role="tab"
                    title="Write or edit the English version of this article"
                    aria-selected={editorLangTab === "en"}
                    onClick={() => setEditorLangTab("en")}
                    className={cn(
                      "relative z-10 rounded-lg px-3 py-1.5 font-semibold whitespace-nowrap transition-colors",
                      editorLangTab === "en" ? "text-text" : "text-muted hover:text-text"
                    )}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    role="tab"
                    title="Write or inspect the Hindi version (Devanagari font, spellcheck hi)"
                    aria-selected={editorLangTab === "hi"}
                    onClick={() => setEditorLangTab("hi")}
                    className={cn(
                      "relative z-10 rounded-lg px-3 py-1.5 font-semibold whitespace-nowrap transition-colors",
                      editorLangTab === "hi" ? "text-text" : "text-muted hover:text-text"
                    )}
                  >
                    हिन्दी (Hindi)
                  </button>
                  <button
                    type="button"
                    role="tab"
                    title="Side-by-side comparison showing English and Hindi editors together"
                    aria-selected={editorLangTab === "stacked"}
                    onClick={() => setEditorLangTab("stacked")}
                    className={cn(
                      "relative z-10 rounded-lg px-3 py-1.5 font-semibold whitespace-nowrap transition-colors",
                      editorLangTab === "stacked" ? "text-text" : "text-muted hover:text-text"
                    )}
                  >
                    Stacked (EN + HI)
                  </button>
                  {/* Animated sliding underline + active background pill */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-lg bg-[var(--admin-card)] shadow-xs transition-transform duration-200 ease-[var(--ease-out)] motion-reduce:transition-none",
                      editorLangTab === "en"
                        ? "translate-x-0"
                        : editorLangTab === "hi"
                          ? "translate-x-full"
                          : "translate-x-[200%]"
                    )}
                  >
                    <span className="absolute right-3 bottom-0 left-3 h-[2.5px] rounded-full bg-brand-red" />
                  </span>
                </div>
              </div>

              {/* Translation Provider Status + Action Toolbar */}
              {!translationStatus?.configured ? (
                <div
                  data-testid="translation-not-configured-notice"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-yellow/40 bg-brand-yellow/10 px-3 py-2 text-xs text-text"
                >
                  <span>
                    <strong>Translation disabled:</strong>{" "}
                    {translationStatus?.providerLabel || translationStatus?.provider || "none"} (
                    {translationStatus?.reason || "disabled"}).{" "}
                    {translationStatus?.setupHint || "Configure TRANSLATE_PROVIDER on the server."}
                  </span>
                  <Link href="/admin/settings" className="font-semibold text-brand-blue underline">
                    View Settings
                  </Link>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs">
                  {(() => {
                    const targetLang: "en" | "hi" =
                      editorLangTab === "en" && hiStatus === "Ready" && enStatus !== "Ready"
                        ? "en"
                        : editorLangTab === "hi"
                          ? "hi"
                          : enStatus === "Ready" && hiStatus !== "Ready"
                            ? "hi"
                            : editorLangTab === "en"
                              ? "en"
                              : "hi";
                    const sourceLang: "en" | "hi" = targetLang === "hi" ? "en" : "hi";
                    const sourceReady =
                      sourceLang === "en" ? enStatus === "Ready" : hiStatus === "Ready";
                    const targetMeta = form.translationMeta?.[targetLang];
                    const targetReady =
                      targetLang === "en" ? enStatus === "Ready" : hiStatus === "Ready";
                    const targetIsManual =
                      targetReady && (targetMeta?.source === "manual" || !targetMeta?.source);
                    const targetIsAuto = targetReady && targetMeta?.source === "auto";
                    const isPendingRetry =
                      targetMeta?.jobStatus === "pending-retry" ||
                      form.translationJob?.status === "pending-retry";
                    const isFailed =
                      targetMeta?.jobStatus === "failed" ||
                      form.translationJob?.status === "failed";

                    return (
                      <>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                          {isFailed ? (
                            <span className="font-semibold text-brand-red">
                              Last translation failed:{" "}
                              {form.translationJob?.lastError ||
                                targetMeta?.jobError ||
                                "Unknown error"}
                            </span>
                          ) : isPendingRetry ? (
                            <span className="font-semibold text-[var(--admin-status-amber-text)]">
                              Pending retry (rate-limited):{" "}
                              {form.translationJob?.lastError ||
                                targetMeta?.jobError ||
                                "Queued for automatic cron retry."}
                            </span>
                          ) : translationStatus.circuitOpenUntil ? (
                            <span className="font-semibold text-[var(--admin-status-amber-text)]">
                              Free provider paused until{" "}
                              {new Date(translationStatus.circuitOpenUntil).toLocaleTimeString(
                                "en-IN",
                                { timeZone: "Asia/Kolkata" }
                              )}{" "}
                              IST after rate limit
                            </span>
                          ) : translationStatus.budget.isPaused100 ? (
                            <span className="font-semibold text-brand-red">
                              Translation paused (100% monthly budget used)
                            </span>
                          ) : (
                            <span>
                              Provider:{" "}
                              <strong className="text-text uppercase">
                                {translationStatus.provider}
                              </strong>{" "}
                              · Target:{" "}
                              <strong className="text-text">
                                {targetLang === "hi" ? "Hindi" : "English"}
                              </strong>
                              {targetIsAuto && targetMeta?.translatedAt
                                ? ` · Auto-translated ${new Date(targetMeta.translatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`
                                : ""}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={translationBusy || !form.id || !sourceReady}
                            onClick={() => {
                              if (targetIsManual) {
                                setConfirmTranslationAction({
                                  action: "translate",
                                  sourceLang,
                                  targetLang,
                                  targetIsManual: true,
                                });
                                setManualOverwriteChecked(false);
                              } else {
                                void executeTranslationAction({
                                  action: isFailed || isPendingRetry ? "retry" : "translate",
                                  sourceLang,
                                  targetLang,
                                });
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-blue px-2.5 py-1 text-[11px] font-semibold text-on-brand hover:opacity-95 disabled:opacity-50"
                          >
                            <Sparkles className="h-3 w-3" />
                            <span>
                              {translationBusy
                                ? "Translating..."
                                : isFailed || isPendingRetry
                                  ? "Retry"
                                  : "Translate now"}
                            </span>
                          </button>

                          {targetReady && (
                            <button
                              type="button"
                              disabled={translationBusy || !form.id || !sourceReady}
                              onClick={() => {
                                setConfirmTranslationAction({
                                  action: "retranslate",
                                  sourceLang,
                                  targetLang,
                                  targetIsManual,
                                });
                                setManualOverwriteChecked(false);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-[var(--admin-card)] px-2.5 py-1 text-[11px] font-semibold text-text hover:bg-[var(--admin-card-subtle)] disabled:opacity-50"
                            >
                              <RefreshCw className="h-3 w-3" />
                              <span>Re-translate from {sourceLang.toUpperCase()}</span>
                            </button>
                          )}

                          {targetMeta?.edited && (
                            <button
                              type="button"
                              disabled={translationBusy || !form.id || !sourceReady}
                              onClick={() => {
                                setConfirmTranslationAction({
                                  action: "revert",
                                  sourceLang,
                                  targetLang,
                                  targetIsManual: true,
                                });
                                setManualOverwriteChecked(false);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-[var(--admin-card)] px-2.5 py-1 text-[11px] font-semibold text-text hover:bg-[var(--admin-card-subtle)] disabled:opacity-50"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Revert to auto</span>
                            </button>
                          )}

                          {targetIsAuto && !targetMeta?.reviewed && (
                            <button
                              type="button"
                              disabled={translationBusy || !form.id}
                              onClick={() =>
                                void executeTranslationAction({
                                  action: "review",
                                  targetLang,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--admin-status-green-text)]/40 bg-[var(--admin-status-green-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--admin-status-green-text)] hover:opacity-90 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Mark as reviewed</span>
                            </button>
                          )}
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

              {confirmTranslationAction && (
                <div
                  role="alertdialog"
                  aria-label="Confirm translation overwrite"
                  className="space-y-2 rounded-xl border border-brand-red/40 bg-brand-red/5 p-3 text-xs"
                >
                  <p className="font-semibold text-text">
                    {confirmTranslationAction.targetIsManual
                      ? `Warning: The ${confirmTranslationAction.targetLang === "hi" ? "Hindi" : "English"} version has manual text. Overwrite it from ${confirmTranslationAction.sourceLang.toUpperCase()}?`
                      : `Confirm re-translating the auto-generated ${confirmTranslationAction.targetLang === "hi" ? "Hindi" : "English"} edition from ${confirmTranslationAction.sourceLang.toUpperCase()}?`}
                  </p>
                  {confirmTranslationAction.targetIsManual && (
                    <label className="flex items-center gap-2 text-[11px] text-text">
                      <input
                        type="checkbox"
                        checked={manualOverwriteChecked}
                        onChange={(e) => setManualOverwriteChecked(e.target.checked)}
                        className="h-3.5 w-3.5 rounded accent-brand-red"
                      />
                      <span>
                        Yes, replace the manually edited{" "}
                        {confirmTranslationAction.targetLang.toUpperCase()} content.
                      </span>
                    </label>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={
                        translationBusy ||
                        (confirmTranslationAction.targetIsManual && !manualOverwriteChecked)
                      }
                      onClick={() =>
                        void executeTranslationAction({
                          action: confirmTranslationAction.action,
                          sourceLang: confirmTranslationAction.sourceLang,
                          targetLang: confirmTranslationAction.targetLang,
                          confirmOverwriteManual: manualOverwriteChecked,
                        })
                      }
                      className="rounded-lg bg-brand-red px-3 py-1 text-[11px] font-semibold text-on-brand disabled:opacity-50"
                    >
                      {translationBusy ? "Working..." : "Confirm Overwrite"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmTranslationAction(null);
                        setManualOverwriteChecked(false);
                      }}
                      className="rounded-lg border border-border bg-[var(--admin-card)] px-3 py-1 text-[11px] font-semibold text-muted hover:text-text"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Per-Language Publishing Readiness Checklist */}
              <div
                aria-label="Language readiness checklist"
                className="grid gap-2.5 rounded-xl border border-border bg-[var(--admin-card-subtle)] p-3 text-[11px] sm:grid-cols-2"
              >
                {(
                  [
                    { code: "English", status: enStatus, checks: enChecks },
                    { code: "हिन्दी (Hindi)", status: hiStatus, checks: hiChecks },
                  ] as const
                ).map((row) => (
                  <div key={row.code} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-text">{row.code} Checklist</span>
                      <span
                        className={cn(
                          "rounded-pill px-2 py-0.5 text-[10px] font-bold uppercase",
                          row.status === "Ready"
                            ? "bg-[var(--admin-status-green-bg)] text-[var(--admin-status-green-text)]"
                            : row.status === "Draft"
                              ? "bg-[var(--admin-status-amber-bg)] text-[var(--admin-status-amber-text)]"
                              : "bg-[var(--admin-card)] text-muted"
                        )}
                      >
                        {row.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                      {(
                        [
                          { label: "Title", ok: row.checks.title },
                          { label: "Standfirst", ok: row.checks.standfirst },
                          { label: "Body", ok: row.checks.body },
                        ] as const
                      ).map((item) => (
                        <span
                          key={item.label}
                          className={cn(
                            "inline-flex items-center gap-1 font-medium",
                            item.ok ? "text-[var(--admin-status-green-text)]" : "text-muted"
                          )}
                        >
                          {item.ok ? (
                            <CheckCircle2 className="h-3 w-3 shrink-0" />
                          ) : (
                            <Circle className="h-3 w-3 shrink-0 opacity-60" />
                          )}
                          <span>{item.label}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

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
                value={form.slug}
                onChange={(e) => {
                  setSlugLocked(true);
                  updateField("slug", e.target.value.toLowerCase());
                }}
                placeholder="story-url-slug"
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 font-mono text-xs text-text focus:border-brand-blue focus:outline-none"
              />
            </div>

            {/* ENGLISH + HINDI EDITION CONTAINER (side-by-side grid in Stacked mode, mounted always so state never resets) */}
            <div
              className={cn(
                editorLangTab === "stacked"
                  ? "grid gap-6 lg:grid-cols-2 lg:items-start"
                  : "space-y-4"
              )}
            >
              {/* ENGLISH EDITION BLOCK */}
              <div
                className={cn(
                  "space-y-4",
                  !(editorLangTab === "en" || editorLangTab === "stacked") && "hidden"
                )}
              >
                {editorLangTab === "stacked" && (
                  <div className="flex items-center justify-between rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2">
                    <span className="font-heading text-xs font-bold tracking-wide text-text uppercase">
                      English Edition
                    </span>
                    <span className="text-[11px] text-muted">
                      {enWordCount} words · {enReadTime} min read ({enStatus})
                    </span>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="art-title"
                      className="mb-1.5 block text-xs font-semibold text-text"
                    >
                      Headline (English)
                    </label>
                    <input
                      id="art-title"
                      value={form.title}
                      onChange={(e) => handleTitleChange(e.target.value)}
                      placeholder="Enter a sharp, youth-first editorial headline..."
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2.5 font-heading text-base font-bold text-text focus:border-brand-blue focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="art-highlight"
                      className="mb-1.5 block text-xs font-semibold text-text"
                    >
                      Hero Highlight Word (English)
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
                    Dek / Excerpt (English)
                  </label>
                  <textarea
                    id="art-excerpt"
                    rows={2}
                    value={form.excerpt}
                    onChange={(e) => updateField("excerpt", e.target.value)}
                    placeholder="Two crisp sentences summarizing why this story matters..."
                    className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2 text-sm text-text focus:border-brand-blue focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-text">
                    Story Body (English)
                  </label>
                  <TiptapEditor
                    lang="en"
                    headline={form.title}
                    value={form.body}
                    onChange={(html) => updateField("body", html)}
                    onPickMediaImage={(cb) => setMediaModalCallback(() => cb)}
                  />
                </div>

                {/* English Key Takeaways */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-text">
                    Key Takeaways (English — auto-renders summary box when filled)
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

                {/* English Pull-Quote + Cover Alt/Caption + English SEO */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="art-pullquote"
                      className="mb-1.5 block text-xs font-semibold text-text"
                    >
                      Pull-Quote (English — optional editorial highlight)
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
                  <div className="space-y-2">
                    <label
                      htmlFor="art-cover-caption-en"
                      className="block text-xs font-semibold text-text"
                    >
                      Caption (English)
                    </label>
                    <input
                      id="art-cover-caption-en"
                      value={form.heroImage.caption}
                      onChange={(e) =>
                        updateField("heroImage", { ...form.heroImage, caption: e.target.value })
                      }
                      placeholder="Photo caption & credit (optional)"
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 rounded-xl border border-border bg-[var(--admin-card-subtle)] p-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="art-seo-title-en"
                      className="mb-1 block text-xs font-semibold text-text"
                    >
                      English SEO Title
                    </label>
                    <input
                      id="art-seo-title-en"
                      value={form.seo.title}
                      onChange={(e) => updateField("seo", { ...form.seo, title: e.target.value })}
                      placeholder="Optional English SEO title"
                      className="w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="art-seo-desc-en"
                      className="mb-1 block text-xs font-semibold text-text"
                    >
                      English SEO Description
                    </label>
                    <input
                      id="art-seo-desc-en"
                      value={form.seo.description}
                      onChange={(e) =>
                        updateField("seo", { ...form.seo, description: e.target.value })
                      }
                      placeholder="Optional English meta description"
                      className="w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* HINDI EDITION BLOCK (kept mounted so switching tabs never loses text) */}
              <div
                lang="hi"
                dir="ltr"
                className={cn(
                  "space-y-4",
                  editorLangTab === "stacked" &&
                    "border-t-2 border-dashed border-border pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6",
                  !(editorLangTab === "hi" || editorLangTab === "stacked") && "hidden"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2">
                  <div>
                    <span className="font-heading text-xs font-bold text-text">
                      हिन्दी संस्करण · Hindi Edition
                    </span>
                    <p className="text-[11px] text-muted">
                      {form.translationMeta?.hi?.source === "auto"
                        ? "स्वचालित अनुवाद (संपादन करने पर यह मैनुअल हो जाएगा)।"
                        : "देवनागरी संपादक — मैनुअल लेखन या स्वचालित अनुवाद।"}
                    </p>
                  </div>
                  <span className="text-[11px] text-muted">
                    {hiWordCount} शब्द · {hiReadTime} min read (160 WPM · {hiStatus})
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="art-title-hi"
                      className="mb-1.5 block text-xs font-semibold text-text"
                    >
                      शीर्षक (Hindi Headline)
                    </label>
                    <input
                      id="art-title-hi"
                      lang="hi"
                      dir="ltr"
                      spellCheck
                      value={form.titleHi}
                      onChange={(e) => updateField("titleHi", e.target.value)}
                      placeholder="हिंदी शीर्षक लिखें..."
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2.5 [font-family:var(--font-devanagari),sans-serif] text-base leading-[1.6] font-bold tracking-normal text-text focus:border-brand-blue focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="art-highlight-hi"
                      className="mb-1.5 block text-xs font-semibold text-text"
                    >
                      हाइलाइट शब्द (Hindi Hero Highlight Word)
                    </label>
                    <input
                      id="art-highlight-hi"
                      lang="hi"
                      dir="ltr"
                      spellCheck
                      value={defaultHiMeta.heroHighlight}
                      onChange={(e) => updateHiMeta("heroHighlight", e.target.value)}
                      placeholder="जैसे: बांग्लादेश"
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2.5 [font-family:var(--font-devanagari),sans-serif] text-sm leading-[1.6] tracking-normal text-text focus:border-brand-blue focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="art-excerpt-hi"
                    className="mb-1.5 block text-xs font-semibold text-text"
                  >
                    संक्षिप्त विवरण / Standfirst (Hindi Excerpt)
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
                    className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2 [font-family:var(--font-devanagari),sans-serif] text-sm leading-[1.65] tracking-normal text-text focus:border-brand-blue focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-text">
                    पूरी रिपोर्ट (Hindi Story Body)
                  </label>
                  <TiptapEditor
                    lang="hi"
                    headline={form.titleHi || form.title}
                    value={form.bodyHi || ""}
                    onChange={(html) => updateField("bodyHi", html)}
                    onPickMediaImage={(cb) => setMediaModalCallback(() => cb)}
                  />
                </div>

                {/* Hindi Key Takeaways */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-text">
                    मुख्य बिंदु (Hindi Key Takeaways — Optional)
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
                      className="flex-1 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 [font-family:var(--font-devanagari),sans-serif] text-xs text-text focus:border-brand-blue focus:outline-none"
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
                          className="flex items-center justify-between gap-2 rounded-lg bg-[var(--admin-card-subtle)] px-3 py-1.5 [font-family:var(--font-devanagari),sans-serif] text-xs leading-relaxed text-text"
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

                {/* Hindi Pull-Quote + Cover Alt/Caption + Hindi SEO */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="art-pullquote-hi"
                      className="mb-1.5 block text-xs font-semibold text-text"
                    >
                      प्रमुख उद्धरण (Hindi Pull-Quote)
                    </label>
                    <textarea
                      id="art-pullquote-hi"
                      lang="hi"
                      rows={2}
                      value={form.pullQuoteHi || ""}
                      onChange={(e) => updateField("pullQuoteHi", e.target.value)}
                      placeholder="मुख्य उद्धरण..."
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2 [font-family:var(--font-devanagari),sans-serif] text-xs leading-relaxed text-text focus:border-brand-blue focus:outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label
                      htmlFor="art-cover-caption-hi"
                      className="block text-xs font-semibold text-text"
                    >
                      कैप्शन (Hindi Caption)
                    </label>
                    <input
                      id="art-cover-caption-hi"
                      lang="hi"
                      value={defaultHiMeta.coverCaption}
                      onChange={(e) => updateHiMeta("coverCaption", e.target.value)}
                      placeholder="फ़ोटो कैप्शन और क्रेडिट (वैकल्पिक)"
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 [font-family:var(--font-devanagari),sans-serif] text-xs text-text focus:border-brand-blue focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 rounded-xl border border-border bg-[var(--admin-card-subtle)] p-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="art-seo-title-hi"
                      className="mb-1 block text-xs font-semibold text-text"
                    >
                      Hindi SEO Title
                    </label>
                    <input
                      id="art-seo-title-hi"
                      lang="hi"
                      value={defaultHiMeta.seoTitle}
                      onChange={(e) => updateHiMeta("seoTitle", e.target.value)}
                      placeholder="वैकल्पिक हिंदी SEO शीर्षक"
                      className="w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 [font-family:var(--font-devanagari),sans-serif] text-xs text-text focus:border-brand-blue focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="art-seo-desc-hi"
                      className="mb-1 block text-xs font-semibold text-text"
                    >
                      Hindi SEO Description
                    </label>
                    <input
                      id="art-seo-desc-hi"
                      lang="hi"
                      value={defaultHiMeta.seoDescription}
                      onChange={(e) => updateHiMeta("seoDescription", e.target.value)}
                      placeholder="वैकल्पिक हिंदी मेटा विवरण"
                      className="w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 [font-family:var(--font-devanagari),sans-serif] text-xs text-text focus:border-brand-blue focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bilingual (Hindi optional) + SEO Live Preview */}
          <div className="grid gap-5 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card md:grid-cols-2">
            <div className="space-y-3">
              <h2 className="font-heading text-sm font-bold text-text">
                Related Stories Override (Optional)
              </h2>
              <p className="text-xs text-muted">
                Leave unselected to automatically rank by category, shared tags, and recency. Select
                up to 4 stories below to pin manually.
              </p>
              <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-border bg-[var(--admin-card-subtle)] p-2.5 text-xs">
                {relatedCandidates
                  .filter((c) => c.id !== form.id)
                  .slice(0, 30)
                  .map((cand) => {
                    const selected = (form.relatedArticleIds ?? []).includes(cand.id);
                    return (
                      <label
                        key={cand.id}
                        className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 hover:bg-[var(--admin-card)]"
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => {
                            const cur = form.relatedArticleIds ?? [];
                            const next = selected
                              ? cur.filter((id) => id !== cand.id)
                              : [...cur, cand.id].slice(0, 6);
                            updateField("relatedArticleIds", next);
                          }}
                        />
                        <span className="min-w-0 flex-1 truncate font-medium text-text">
                          {cand.title}
                        </span>
                        <span className="text-[10px] font-bold text-muted uppercase">
                          {cand.category}
                        </span>
                      </label>
                    );
                  })}
                {relatedCandidates.length === 0 && (
                  <p className="p-2 text-muted">Publish more articles to pick manually.</p>
                )}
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
              <input
                type="url"
                value={form.seo.canonicalUrl || ""}
                onChange={(e) => updateField("seo", { ...form.seo, canonicalUrl: e.target.value })}
                placeholder="Canonical URL override (optional, defaults to khabarbygenz.in/article/...)"
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
              />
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
          {/* Publishing & Schedule Box (Asia/Kolkata IST) */}
          <div className="space-y-3.5 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-sm font-bold text-text">Publish &amp; Schedule</h2>
              <span className="rounded-pill bg-[var(--admin-status-blue-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--admin-status-blue-text)]">
                IST (Asia/Kolkata)
              </span>
            </div>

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

            <div>
              <label htmlFor="art-status" className="mb-1 block text-xs font-semibold text-text">
                Workflow Status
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
                <option value="scheduled">Scheduled (Future IST)</option>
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
                <p className="mt-1 text-[11px] leading-snug text-muted">
                  Default language for direct links and{" "}
                  <code className="font-mono">hreflang x-default</code>; it does not hide the other
                  language.
                </p>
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
                  max={600}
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
              <label
                htmlFor="art-display-mode"
                className="mb-1 block text-xs font-semibold text-text"
              >
                Public Bilingual Display Mode
              </label>
              <select
                id="art-display-mode"
                value={form.displayMode ?? "toggle"}
                onChange={(e) =>
                  updateField("displayMode", e.target.value === "stacked" ? "stacked" : "toggle")
                }
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-medium text-text focus:border-brand-blue focus:outline-none"
              >
                <option value="toggle">EN | हिन्दी Switcher (Default)</option>
                <option value="stacked">Stacked (English first, Hindi below)</option>
              </select>
              <p className="mt-1 text-[11px] leading-snug text-muted">
                How READERS see it: &ldquo;EN | हिन्दी Switcher&rdquo; = reader picks a language and
                article appears in each language&apos;s listings; &ldquo;Stacked on one page&rdquo;
                = English section then Hindi section on the same article page.
              </p>
            </div>

            <div>
              <label
                htmlFor="art-auto-translate"
                className="mb-1 block text-xs font-semibold text-text"
              >
                Auto-Translate
              </label>
              <select
                id="art-auto-translate"
                value={
                  form.autoTranslate === true
                    ? "on"
                    : form.autoTranslate === false
                      ? "off"
                      : "default"
                }
                onChange={(e) =>
                  updateField(
                    "autoTranslate",
                    e.target.value === "on" ? true : e.target.value === "off" ? false : null
                  )
                }
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-medium text-text focus:border-brand-blue focus:outline-none"
              >
                <option value="default">
                  Site Default ({globalAutoTranslate ? "Enabled" : "Disabled"})
                </option>
                <option value="on">Enabled for this article</option>
                <option value="off">Disabled (Manual only)</option>
              </select>
            </div>

            {form.status !== "scheduled" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">
                  Published Date &amp; Time (IST — future dates auto-schedule)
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
                      updateField("publishedAt", e.target.value ? `${e.target.value}T${t}` : "");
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
                      updateField("publishedAt", e.target.value ? `${d}T${e.target.value}` : d);
                    }}
                    className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-2.5 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                  />
                </div>
              </div>
            )}

            {form.status === "scheduled" && (
              <div className="space-y-2 rounded-xl border border-[var(--admin-status-purple-text)]/25 bg-[var(--admin-status-purple-bg)]/40 p-3">
                <label className="block text-xs font-semibold text-text">
                  Go-Live Date &amp; Time (IST, Asia/Kolkata) *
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
                      updateField("scheduledAt", e.target.value ? `${e.target.value}T${t}` : "");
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
                      updateField("scheduledAt", e.target.value ? `${d}T${e.target.value}` : "");
                    }}
                    className="w-full rounded-xl border border-border bg-[var(--admin-card)] px-2.5 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                  />
                </div>
                <p className="text-[11px] text-muted">
                  Stored safely in UTC. Invisible publicly until this exact IST minute arrives.
                </p>
                {currentUserRole !== "author" && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => submitSave("scheduled", { reviewRequested: false })}
                    className="w-full rounded-xl bg-brand-blue px-3 py-2 text-xs font-semibold text-on-brand shadow-card hover:opacity-95 disabled:opacity-50"
                  >
                    {saving ? "Scheduling..." : "Confirm Scheduled Publish"}
                  </button>
                )}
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
              <div className="space-y-3">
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

            <div className="space-y-2 rounded-xl border border-border bg-[var(--admin-card-subtle)] p-3 text-xs">
              <label className="flex items-center justify-between gap-2 font-semibold text-text">
                <span>Show in Hero Carousel</span>
                <input
                  type="checkbox"
                  checked={form.showInHero ?? true}
                  onChange={(e) => updateField("showInHero", e.target.checked)}
                  className="h-4 w-4 rounded accent-brand-blue"
                />
              </label>
              <label className="flex items-center justify-between gap-2 font-semibold text-text">
                <span>Allow Reader Reactions / Feedback</span>
                <input
                  type="checkbox"
                  checked={form.allowComments ?? true}
                  onChange={(e) => updateField("allowComments", e.target.checked)}
                  className="h-4 w-4 rounded accent-brand-blue"
                />
              </label>
            </div>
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

            {editorLangTab === "hi" && (
              <div>
                <label htmlFor="art-tag-hi" className="mb-1 block text-xs font-semibold text-text">
                  Tag (Hindi / हिन्दी)
                </label>
                <input
                  id="art-tag-hi"
                  lang="hi"
                  value={form.tagHi ?? ""}
                  onChange={(e) => updateField("tagHi", e.target.value)}
                  placeholder="उदा. राजनीति, स्टार्टअप..."
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                />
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
          <div
            data-testid="hero-image-panel"
            className="space-y-3.5 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card"
          >
            <h2 className="font-heading text-sm font-bold text-text">Hero Image & Focal Point</h2>

            {/* 1. Preview */}
            {form.heroImage.src ? (
              <div>
                <p className="mb-1.5 text-[11px] text-muted">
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
                    alt={deriveImageAltText({
                      caption: form.heroImage.caption,
                      headline: form.title || form.titleHi,
                      fallback: "Hero preview",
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
                <span>No cover image selected yet</span>
              </div>
            )}

            {/* 2. Upload / Choose from Library / Replace / Remove */}
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand-blue px-3 py-2 text-xs font-semibold text-on-brand">
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {uploadingHero
                    ? heroUploadStage === "optimizing"
                      ? "Optimizing image..."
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
                Choose from Library
              </button>
              {form.heroImage.src && (
                <button
                  type="button"
                  onClick={() => {
                    setHeroUploadError("");
                    setFailedHeroFile(null);
                    setForm((prev) => ({
                      ...prev,
                      heroImage: {
                        ...prev.heroImage,
                        src: "",
                      },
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

            {/* 3. Hero image style ("Photo" vs "Graphic") */}
            <div>
              <span className="mb-1.5 block text-xs font-medium text-muted">Hero image style</span>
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
              <p className="mt-1 text-[11px] text-muted">
                Use &ldquo;Graphic&rdquo; for infographics/posters with embedded text so it stays
                sharp on the right without sitting behind the headline.
              </p>
            </div>

            {/* 4. Caption (per active language) */}
            <div>
              <label
                htmlFor="art-hero-caption"
                className="mb-1 block text-xs font-medium text-muted"
              >
                {editorLangTab === "hi" ? "Caption (Hindi / हिन्दी)" : "Caption (English)"}
              </label>
              <input
                id="art-hero-caption"
                lang={editorLangTab === "hi" ? "hi" : "en"}
                value={editorLangTab === "hi" ? defaultHiMeta.coverCaption : form.heroImage.caption}
                onChange={(e) => {
                  const val = e.target.value;
                  if (editorLangTab === "hi") {
                    updateHiMeta("coverCaption", val);
                  } else {
                    updateField("heroImage", { ...form.heroImage, caption: val, credit: "" });
                  }
                }}
                placeholder={
                  editorLangTab === "hi"
                    ? "फ़ोटो कैप्शन और क्रेडिट (वैकल्पिक)"
                    : "Photo caption and credit (optional)"
                }
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
              />
            </div>

            {/* 4. Advanced image options (collapsed thumbnail pickers, zero raw URLs) */}
            <div className="border-t border-border pt-3">
              <button
                type="button"
                aria-expanded={advancedImagesOpen}
                onClick={() => setAdvancedImagesOpen((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-semibold text-muted hover:text-text"
              >
                <span>Advanced image options</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 transition-transform duration-150",
                    advancedImagesOpen && "rotate-180"
                  )}
                />
              </button>

              {advancedImagesOpen && (
                <div className="mt-3 space-y-3.5">
                  {overrideError && (
                    <div
                      role="alert"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-red/40 bg-[var(--admin-status-red-bg)] px-3 py-2 text-xs text-[var(--admin-status-red-text)]"
                    >
                      <span>{overrideError}</span>
                      <div className="flex items-center gap-2">
                        {failedOverrideUpload && (
                          <button
                            type="button"
                            onClick={() =>
                              void uploadOverrideFile(
                                failedOverrideUpload.target,
                                failedOverrideUpload.file
                              )
                            }
                            className="rounded-md bg-brand-red px-2 py-0.5 text-[11px] font-bold text-on-brand"
                          >
                            Retry
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setOverrideError("");
                            setFailedOverrideUpload(null);
                          }}
                          className="font-bold underline"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Card Cover Image Override */}
                  <div className="space-y-1.5 rounded-xl border border-border bg-[var(--admin-card-subtle)] p-2.5">
                    <span className="block text-[11px] font-semibold text-text">
                      Card Cover Image Override
                    </span>
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-[var(--admin-card)] text-[10px] text-muted">
                        {form.thumbnailSrc ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={form.thumbnailSrc}
                            alt="Card cover override"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span>Hero</span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-brand-blue px-2.5 py-1 text-[11px] font-semibold text-on-brand">
                          <Upload className="h-3 w-3" />
                          <span>{uploadingOverride === "card" ? "Optimizing..." : "Upload"}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif,.heic,.heif"
                            className="sr-only"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = "";
                              if (f) void uploadOverrideFile("card", f);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setMediaModalCallback(() => (url: string) => {
                              setOverrideError("");
                              updateField("thumbnailSrc", url);
                            })
                          }
                          className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-text hover:bg-[var(--admin-card)]"
                        >
                          Library
                        </button>
                        {form.thumbnailSrc && (
                          <button
                            type="button"
                            onClick={() => updateField("thumbnailSrc", "")}
                            className="rounded-lg border border-brand-red/30 px-2 py-1 text-[11px] font-semibold text-brand-red hover:bg-[var(--admin-status-red-bg)]"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* OG Share Image Override */}
                  <div className="space-y-1.5 rounded-xl border border-border bg-[var(--admin-card-subtle)] p-2.5">
                    <span className="block text-[11px] font-semibold text-text">
                      OG Share Image Override
                    </span>
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-[var(--admin-card)] text-[10px] text-muted">
                        {form.seo.ogImage ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={form.seo.ogImage}
                            alt="OG share override"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span>Hero</span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-brand-blue px-2.5 py-1 text-[11px] font-semibold text-on-brand">
                          <Upload className="h-3 w-3" />
                          <span>{uploadingOverride === "og" ? "Optimizing..." : "Upload"}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif,.heic,.heif"
                            className="sr-only"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = "";
                              if (f) void uploadOverrideFile("og", f);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setMediaModalCallback(() => (url: string) => {
                              setOverrideError("");
                              updateField("seo", { ...form.seo, ogImage: url });
                            })
                          }
                          className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-text hover:bg-[var(--admin-card)]"
                        >
                          Library
                        </button>
                        {form.seo.ogImage && (
                          <button
                            type="button"
                            onClick={() => updateField("seo", { ...form.seo, ogImage: "" })}
                            className="rounded-lg border border-brand-red/30 px-2 py-1 text-[11px] font-semibold text-brand-red hover:bg-[var(--admin-status-red-bg)]"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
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

      {previewOpen && (
        <LivePreviewModal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          initialLocale={editorLangTab === "hi" ? "hi" : "en"}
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
            displayMode: form.displayMode,
            category: form.category,
            tag: form.tag,
            tags: form.tags,
            authorId: form.authorId,
            heroImage: form.heroImage,
            status: form.status,
            readTimeMinutes: form.readTimeMinutes,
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
