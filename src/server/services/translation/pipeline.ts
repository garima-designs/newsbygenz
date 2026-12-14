import crypto from "node:crypto";
import { after } from "next/server";
import { computeReadTimeMinutes, deriveImageAltText, generateAutoSeoMeta } from "@/lib/editorial";
import { hasMeaningfulHtmlOrText } from "@/i18n/localized";
import { sanitizeArticleHtml } from "@/server/auth/security";
import type { UserDto } from "@/server/auth/session";
import { connectToDatabase } from "@/server/db/connect";
import { ArticleModel, CategoryModel, TagModel, UserModel } from "@/server/models";
import { invalidateContentTags } from "@/server/services/revalidate";
import type { SiteSettingsDto } from "@/types/settings";
import {
  canConsumeTranslationBudget,
  consumeTranslationBudget,
  recordTranslationAuditEntry,
} from "./budget";
import { getFreeProviderCircuitState } from "./free.provider";
import { getTranslationProvider } from "./google.provider";
import { translateHtmlDocumentSafely, translateTextFieldsSafely } from "./html";
import { TranslationRetryableError, type TranslationLocale } from "./types";

export interface LanguageBundleSnapshot {
  title: string;
  standfirst: string;
  body: string;
  keyPoints: string[];
  pullQuote: string;
  coverCaption: string;
  coverAlt: string;
  seoTitle: string;
  seoDescription: string;
  heroHighlight: string;
  source?: "manual" | "auto";
  sourceLang?: TranslationLocale;
  sourceHash?: string;
  translatedAt?: string;
  edited?: boolean;
  reviewed?: boolean;
  jobStatus?: "idle" | "pending" | "pending-retry" | "done" | "failed";
}

export interface TranslationPlan {
  needed: boolean;
  reason?:
    | "autosave"
    | "not_published"
    | "disabled"
    | "not_configured"
    | "budget_paused"
    | "both_manual"
    | "target_is_manual"
    | "unchanged_hash"
    | "no_ready_source";
  sourceLang?: TranslationLocale;
  targetLang?: TranslationLocale;
  sourceHash?: string;
}

export function computeLanguageSourceHash(bundle: {
  title: string;
  standfirst: string;
  body: string;
  keyPoints: string[];
  pullQuote: string;
  coverCaption: string;
  seoTitle: string;
  seoDescription: string;
  heroHighlight: string;
}): string {
  const normalized = JSON.stringify({
    title: (bundle.title || "").trim(),
    standfirst: (bundle.standfirst || "").trim(),
    body: (bundle.body || "").trim(),
    keyPoints: (bundle.keyPoints || []).map((k) => k.trim()).filter(Boolean),
    pullQuote: (bundle.pullQuote || "").trim(),
    coverCaption: (bundle.coverCaption || "").trim(),
    seoTitle: (bundle.seoTitle || "").trim(),
    seoDescription: (bundle.seoDescription || "").trim(),
    heroHighlight: (bundle.heroHighlight || "").trim(),
  });
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
}

export function readLanguageBundleFromDoc(
  doc: Record<string, unknown>,
  lang: TranslationLocale
): LanguageBundleSnapshot {
  const translations = asRecord(doc.translations);
  const rawHi = asRecord(translations.hi);
  const rawEn = asRecord(translations.en);

  if (lang === "hi") {
    return {
      title: String(rawHi.title || doc.titleHi || "").trim(),
      standfirst: String(rawHi.standfirst || doc.excerptHi || "").trim(),
      body: String(rawHi.body || doc.bodyHi || ""),
      keyPoints: Array.isArray(rawHi.keyPoints) ? rawHi.keyPoints.map(String) : [],
      pullQuote: String(rawHi.pullQuote || doc.pullQuoteHi || "").trim(),
      coverCaption: String(rawHi.coverCaption || "").trim(),
      coverAlt: String(rawHi.coverAlt || "").trim(),
      seoTitle: String(rawHi.seoTitle || "").trim(),
      seoDescription: String(rawHi.seoDescription || "").trim(),
      heroHighlight: String(rawHi.heroHighlight || doc.titleHighlightHi || "").trim(),
      source: rawHi.source === "auto" || rawHi.source === "manual" ? rawHi.source : undefined,
      sourceLang:
        rawHi.sourceLang === "en" || rawHi.sourceLang === "hi" ? rawHi.sourceLang : undefined,
      sourceHash: rawHi.sourceHash ? String(rawHi.sourceHash) : undefined,
      translatedAt: rawHi.translatedAt
        ? new Date(rawHi.translatedAt as string | Date).toISOString()
        : undefined,
      edited: Boolean(rawHi.edited),
      reviewed: Boolean(rawHi.reviewed),
      jobStatus:
        rawHi.jobStatus === "pending" ||
        rawHi.jobStatus === "pending-retry" ||
        rawHi.jobStatus === "done" ||
        rawHi.jobStatus === "failed"
          ? rawHi.jobStatus
          : "idle",
    };
  }

  const hero = asRecord(doc.heroImage);
  const seo = asRecord(doc.seo);
  const body = String(rawEn.body || doc.body || "");
  const hiTitle = String(rawHi.title || doc.titleHi || "").trim();
  const topTitle = String(rawEn.title || doc.title || "").trim();
  // When only Hindi was saved, legacy createAdminArticle stored hiTitle into top-level `title` with empty `body`.
  const genuineEnTitle =
    hasMeaningfulHtmlOrText(body) || (topTitle && topTitle !== hiTitle) ? topTitle : "";
  const topExcerpt = String(rawEn.standfirst || doc.excerpt || "").trim();
  const genuineEnExcerpt =
    hasMeaningfulHtmlOrText(body) || (topExcerpt && topExcerpt !== String(rawHi.standfirst || ""))
      ? topExcerpt
      : "";

  return {
    title: genuineEnTitle,
    standfirst: genuineEnExcerpt,
    body,
    keyPoints: Array.isArray(rawEn.keyPoints)
      ? rawEn.keyPoints.map(String)
      : Array.isArray(doc.keyPoints)
        ? doc.keyPoints.map(String)
        : [],
    pullQuote: String(rawEn.pullQuote || doc.pullQuote || "").trim(),
    coverCaption: String(rawEn.coverCaption || hero.caption || "").trim(),
    coverAlt: String(rawEn.coverAlt || hero.alt || "").trim(),
    seoTitle: String(rawEn.seoTitle || seo.title || "").trim(),
    seoDescription: String(rawEn.seoDescription || seo.description || "").trim(),
    heroHighlight: String(rawEn.heroHighlight || doc.titleHighlight || "").trim(),
    source: rawEn.source === "auto" || rawEn.source === "manual" ? rawEn.source : undefined,
    sourceLang:
      rawEn.sourceLang === "en" || rawEn.sourceLang === "hi" ? rawEn.sourceLang : undefined,
    sourceHash: rawEn.sourceHash ? String(rawEn.sourceHash) : undefined,
    translatedAt: rawEn.translatedAt
      ? new Date(rawEn.translatedAt as string | Date).toISOString()
      : undefined,
    edited: Boolean(rawEn.edited),
    reviewed: Boolean(rawEn.reviewed),
    jobStatus:
      rawEn.jobStatus === "pending" ||
      rawEn.jobStatus === "pending-retry" ||
      rawEn.jobStatus === "done" ||
      rawEn.jobStatus === "failed"
        ? rawEn.jobStatus
        : "idle",
  };
}

export function isLanguageBundleReady(bundle: LanguageBundleSnapshot): boolean {
  return Boolean(bundle.title.trim()) && hasMeaningfulHtmlOrText(bundle.body);
}

export async function planArticleTranslation(
  doc: Record<string, unknown>,
  siteSettings?: Pick<SiteSettingsDto, "translation">,
  opts?: {
    isAutosave?: boolean;
    force?: boolean;
    preferredSourceLang?: TranslationLocale;
  }
): Promise<TranslationPlan> {
  if (opts?.isAutosave) return { needed: false, reason: "autosave" };
  if (doc.status !== "published" && doc.status !== "scheduled" && !opts?.force) {
    return { needed: false, reason: "not_published" };
  }

  const autoTranslateFlag = typeof doc.autoTranslate === "boolean" ? doc.autoTranslate : undefined;
  const globalEnabled = siteSettings?.translation?.enabled ?? true;
  if (!opts?.force) {
    if (autoTranslateFlag === false) return { needed: false, reason: "disabled" };
    if (autoTranslateFlag === undefined && !globalEnabled) {
      return { needed: false, reason: "disabled" };
    }
  }

  const provider = getTranslationProvider();
  if (!provider.isConfigured()) {
    return { needed: false, reason: "not_configured" };
  }

  const budgetCheck = await canConsumeTranslationBudget(
    0,
    siteSettings?.translation?.monthlyCharBudget
  );
  if (!budgetCheck.allowed) {
    return { needed: false, reason: "budget_paused" };
  }

  const en = readLanguageBundleFromDoc(doc, "en");
  const hi = readLanguageBundleFromDoc(doc, "hi");
  const enReady = isLanguageBundleReady(en);
  const hiReady = isLanguageBundleReady(hi);

  if (!enReady && !hiReady) {
    return { needed: false, reason: "no_ready_source" };
  }

  const enSource: "manual" | "auto" | undefined = en.source ?? (enReady ? "manual" : undefined);
  const hiSource: "manual" | "auto" | undefined = hi.source ?? (hiReady ? "manual" : undefined);

  let sourceLang: TranslationLocale | undefined;
  let targetLang: TranslationLocale | undefined;

  if (opts?.force && opts?.preferredSourceLang) {
    sourceLang = opts.preferredSourceLang;
    targetLang = sourceLang === "en" ? "hi" : "en";
    const srcBundle = sourceLang === "en" ? en : hi;
    if (!isLanguageBundleReady(srcBundle)) {
      return { needed: false, reason: "no_ready_source" };
    }
  } else {
    if (enReady && hiReady && enSource === "manual" && hiSource === "manual") {
      return { needed: false, reason: "both_manual" };
    }
    if (enReady && enSource === "manual" && (!hiReady || hiSource === "auto")) {
      sourceLang = "en";
      targetLang = "hi";
    } else if (hiReady && hiSource === "manual" && (!enReady || enSource === "auto")) {
      sourceLang = "hi";
      targetLang = "en";
    } else {
      return { needed: false, reason: "target_is_manual" };
    }
  }

  const sourceBundle = sourceLang === "en" ? en : hi;
  const targetBundle = targetLang === "en" ? en : hi;
  const targetReady = targetLang === "en" ? enReady : hiReady;
  const sourceHash = computeLanguageSourceHash(sourceBundle);

  if (
    !opts?.force &&
    targetReady &&
    targetBundle.source === "auto" &&
    targetBundle.sourceHash === sourceHash
  ) {
    return {
      needed: false,
      reason: "unchanged_hash",
      sourceLang,
      targetLang,
      sourceHash,
    };
  }

  if (!opts?.force && targetReady && targetBundle.source === "manual") {
    return { needed: false, reason: "target_is_manual" };
  }

  return {
    needed: true,
    sourceLang,
    targetLang,
    sourceHash,
  };
}

export function markTranslationPendingOnDoc(
  doc: {
    set(path: string, val: unknown): void;
  },
  plan: TranslationPlan
): void {
  if (!plan.needed || !plan.sourceLang || !plan.targetLang || !plan.sourceHash) return;
  const now = new Date();
  doc.set(`translations.${plan.targetLang}.jobStatus`, "pending");
  doc.set(`translations.${plan.targetLang}.jobError`, "");
  doc.set("translationJob", {
    status: "pending",
    sourceLang: plan.sourceLang,
    targetLang: plan.targetLang,
    sourceHash: plan.sourceHash,
    attempts: 0,
    lastError: "",
    queuedAt: now,
    completedAt: null,
  });
}

async function translatePlainTexts(
  texts: string[],
  source: TranslationLocale,
  target: TranslationLocale,
  glossary: string[] = []
): Promise<{ translations: string[]; characters: number }> {
  const provider = getTranslationProvider();
  return translateTextFieldsSafely(texts, { provider, source, target, glossary });
}

export async function translateTaxonomyAndAuthorIfEmpty(params: {
  sourceLang: TranslationLocale;
  targetLang: TranslationLocale;
  categorySlug: string;
  tagNames: string[];
  authorId: string;
  actor?: UserDto;
}): Promise<number> {
  let charsConsumed = 0;
  const provider = getTranslationProvider();
  if (!provider.isConfigured()) return 0;

  // 1. Category description (EN <-> HI) if target empty
  const cat = await CategoryModel.findOne({ slug: params.categorySlug });
  if (cat) {
    const descEn = (cat.description || "").trim();
    const descHi = (cat.descriptionHi || "").trim();
    if (params.sourceLang === "en" && params.targetLang === "hi" && descEn && !descHi) {
      const res = await translatePlainTexts([descEn], "en", "hi");
      if (res.translations[0]?.trim()) {
        cat.descriptionHi = res.translations[0].trim();
        await cat.save();
        charsConsumed += res.characters;
      }
    }
  }

  // 2. Tags (EN -> HI `nameHi` if missing)
  if (params.targetLang === "hi" && params.tagNames.length > 0) {
    const tagDocs = await TagModel.find({
      name: { $in: params.tagNames },
      $or: [{ nameHi: { $exists: false } }, { nameHi: "" }, { nameHi: null }],
    });
    if (tagDocs.length > 0) {
      const inputs = tagDocs.map((t) => t.name);
      const res = await translatePlainTexts(inputs, "en", "hi");
      charsConsumed += res.characters;
      await Promise.all(
        tagDocs.map((tagDoc, i) => {
          const translated = res.translations[i]?.trim();
          if (translated && !tagDoc.nameHi) {
            tagDoc.nameHi = translated;
            return tagDoc.save();
          }
          return Promise.resolve();
        })
      );
    }
  }

  // 3. Author bio (EN <-> HI) if target bio is empty
  if (params.authorId) {
    const authorDoc = await UserModel.findById(params.authorId);
    if (authorDoc) {
      const bioEn = (authorDoc.bio || "").trim();
      const bioHi = (authorDoc.bioHi || "").trim();
      if (params.sourceLang === "en" && params.targetLang === "hi" && bioEn && !bioHi) {
        const res = await translatePlainTexts([bioEn], "en", "hi");
        if (res.translations[0]?.trim()) {
          authorDoc.bioHi = res.translations[0].trim();
          await authorDoc.save();
          charsConsumed += res.characters;
        }
      } else if (params.sourceLang === "hi" && params.targetLang === "en" && bioHi && !bioEn) {
        const res = await translatePlainTexts([bioHi], "hi", "en");
        if (res.translations[0]?.trim()) {
          authorDoc.bio = res.translations[0].trim();
          await authorDoc.save();
          charsConsumed += res.characters;
        }
      }
    }
  }

  return charsConsumed;
}

export async function runArticleTranslationById(
  articleId: string,
  options?: {
    force?: boolean;
    sourceLang?: TranslationLocale;
    actor?: UserDto;
    trigger?: "publish" | "manual" | "cron";
    htmlTranslator?: (
      html: string,
      opts: { source: TranslationLocale; target: TranslationLocale; glossary: string[] }
    ) => Promise<{ html: string; characters: number }>;
  }
): Promise<{
  status: "done" | "skipped" | "failed" | "pending-retry";
  sourceLang?: TranslationLocale;
  targetLang?: TranslationLocale;
  characters?: number;
  reason?: string;
}> {
  await connectToDatabase();
  const doc = await ArticleModel.findById(articleId);
  if (!doc) {
    return { status: "skipped", reason: "Article not found." };
  }

  const { getSiteSettings } = await import("@/server/repositories/adminOperations.service");
  const siteSettings = await getSiteSettings();
  const docObj = doc.toObject() as unknown as Record<string, unknown>;

  const plan = await planArticleTranslation(docObj, siteSettings, {
    force: options?.force,
    preferredSourceLang: options?.sourceLang,
  });

  if (!plan.needed || !plan.sourceLang || !plan.targetLang || !plan.sourceHash) {
    return { status: "skipped", reason: plan.reason ?? "skipped" };
  }

  const { sourceLang, targetLang, sourceHash } = plan;
  const sourceBundle = readLanguageBundleFromDoc(docObj, sourceLang);
  const provider = getTranslationProvider();
  const glossary = siteSettings.translation?.glossary ?? [];

  try {
    const htmlFn =
      options?.htmlTranslator ??
      (async (
        rawHtml: string,
        cfg: { source: TranslationLocale; target: TranslationLocale; glossary: string[] }
      ) =>
        translateHtmlDocumentSafely(rawHtml, {
          provider,
          source: cfg.source,
          target: cfg.target,
          glossary: cfg.glossary,
        }));

    const plainInputs = [
      sourceBundle.title,
      sourceBundle.standfirst,
      sourceBundle.pullQuote,
      sourceBundle.coverCaption,
      sourceBundle.seoTitle,
      sourceBundle.seoDescription,
      sourceBundle.heroHighlight,
      ...sourceBundle.keyPoints,
    ];

    // Run text metadata then body HTML sequentially so keyless unofficial endpoints never see burst concurrency
    const plainRes = await translatePlainTexts(plainInputs, sourceLang, targetLang, glossary);
    const bodyRes = await htmlFn(sourceBundle.body, {
      source: sourceLang,
      target: targetLang,
      glossary,
    });

    const [
      tTitle,
      tStandfirst,
      tPullQuote,
      tCoverCaption,
      tSeoTitle,
      tSeoDescription,
      tHeroHighlight,
      ...tKeyPoints
    ] = plainRes.translations;

    const cleanBody = bodyRes.html.trim() ? sanitizeArticleHtml(bodyRes.html) : "";
    const derivedAlt = deriveImageAltText({
      caption: tCoverCaption,
      headline: tTitle,
      fallback: "Editorial photograph",
    });

    // Re-fetch latest document to honor concurrent manual edits or newer source updates safely.
    const latestDoc = await ArticleModel.findById(articleId);
    if (!latestDoc) return { status: "skipped", reason: "Article removed during translation." };
    const latestObj = latestDoc.toObject() as unknown as Record<string, unknown>;
    const latestTarget = readLanguageBundleFromDoc(latestObj, targetLang);
    if (
      !options?.force &&
      latestTarget.source === "manual" &&
      isLanguageBundleReady(latestTarget)
    ) {
      return { status: "skipped", reason: "concurrent_manual_edit" };
    }
    const latestSource = readLanguageBundleFromDoc(latestObj, sourceLang);
    const latestSourceHash = computeLanguageSourceHash(latestSource);
    if (!options?.force && latestSourceHash !== sourceHash) {
      return { status: "skipped", reason: "stale_source_changed" };
    }

    const now = new Date();
    const targetReadTime = computeReadTimeMinutes(cleanBody, targetLang);
    const autoTargetSeo = generateAutoSeoMeta({
      title: tTitle || "",
      standfirst: tStandfirst || "",
      body: cleanBody,
    });
    const prevAttempts =
      Number((latestObj.translationJob as { attempts?: number } | undefined)?.attempts ?? 0) || 0;

    const translatedBundle = {
      title: (tTitle || "").trim(),
      standfirst: (tStandfirst || "").trim(),
      body: cleanBody,
      keyPoints: tKeyPoints.map((k) => k.trim()).filter(Boolean),
      pullQuote: (tPullQuote || "").trim(),
      coverCaption: (tCoverCaption || "").trim(),
      coverAlt: derivedAlt,
      seoTitle: (tSeoTitle || autoTargetSeo.seoTitle || tTitle || "").trim(),
      seoDescription: (tSeoDescription || autoTargetSeo.seoDescription || tStandfirst || "").trim(),
      heroHighlight: (tHeroHighlight || "").trim(),
      status: (tTitle && hasMeaningfulHtmlOrText(cleanBody) ? "ready" : "draft") as
        "ready" | "draft",
      readTimeMinutes: targetReadTime,
      source: "auto" as const,
      sourceLang,
      sourceHash,
      translatedAt: now,
      edited: false,
      reviewed: false,
      reviewedAt: null,
      jobStatus: "done" as const,
      jobError: "",
      jobAttempts: prevAttempts + 1,
      lastAttemptAt: now,
    };

    const setPayload: Record<string, unknown> = {
      [`translations.${targetLang}`]: translatedBundle,
      [`translations.${sourceLang}.source`]:
        readLanguageBundleFromDoc(latestObj, sourceLang).source ?? "manual",
      [`translations.${sourceLang}.sourceHash`]: sourceHash,
      translationJob: {
        status: "done",
        sourceLang,
        targetLang,
        sourceHash,
        attempts: prevAttempts + 1,
        lastError: "",
        queuedAt: (latestObj.translationJob as { queuedAt?: Date } | undefined)?.queuedAt ?? now,
        completedAt: now,
      },
    };

    if (targetLang === "hi") {
      setPayload.titleHi = translatedBundle.title;
      setPayload.excerptHi = translatedBundle.standfirst;
      setPayload.bodyHi = translatedBundle.body;
      setPayload.pullQuoteHi = translatedBundle.pullQuote;
      setPayload.titleHighlightHi = translatedBundle.heroHighlight || undefined;
    } else {
      setPayload.title = translatedBundle.title;
      setPayload.excerpt = translatedBundle.standfirst;
      setPayload.body = translatedBundle.body;
      setPayload.keyPoints = translatedBundle.keyPoints;
      setPayload.pullQuote = translatedBundle.pullQuote;
      setPayload.titleHighlight = translatedBundle.heroHighlight || undefined;
      if (translatedBundle.coverCaption) {
        setPayload["heroImage.caption"] = translatedBundle.coverCaption;
      }
      setPayload["heroImage.alt"] = translatedBundle.coverAlt;
      if (translatedBundle.seoTitle) {
        setPayload["seo.title"] = translatedBundle.seoTitle;
      }
      if (translatedBundle.seoDescription) {
        setPayload["seo.description"] = translatedBundle.seoDescription;
      }
    }

    await ArticleModel.updateOne({ _id: latestDoc._id }, { $set: setPayload });

    let extraChars = 0;
    try {
      extraChars = await translateTaxonomyAndAuthorIfEmpty({
        sourceLang,
        targetLang,
        categorySlug: latestDoc.category,
        tagNames: Array.from(
          new Set([latestDoc.tag, ...(latestDoc.tags ?? [])].filter(Boolean) as string[])
        ),
        authorId: latestDoc.author.toString(),
        actor: options?.actor,
      });
    } catch {
      // Secondary taxonomy enrichment never fails article translation
    }

    const totalCharacters = plainRes.characters + bodyRes.characters + extraChars;
    await consumeTranslationBudget(totalCharacters, {
      budget: siteSettings.translation?.monthlyCharBudget,
      actor: options?.actor,
    });

    await recordTranslationAuditEntry({
      actor: options?.actor,
      action: "update",
      targetType: "article",
      targetId: latestDoc._id.toString(),
      summary: `Auto-translated "${sourceBundle.title}" (${sourceLang} -> ${targetLang}, ${totalCharacters} chars)`,
      meta: {
        trigger: options?.trigger ?? "publish",
        sourceLang,
        targetLang,
        sourceHash,
        characters: totalCharacters,
      },
    });

    invalidateContentTags({
      slug: latestDoc.slug,
      category: latestDoc.category,
      tags: latestDoc.tags,
    });

    return { status: "done", sourceLang, targetLang, characters: totalCharacters };
  } catch (err) {
    const safeMsg = (err instanceof Error ? err.message : "Translation failed.").slice(0, 280);
    const now = new Date();
    const prevAttempts =
      Number((docObj.translationJob as { attempts?: number } | undefined)?.attempts ?? 0) || 0;
    const isRetryable = err instanceof TranslationRetryableError;
    const nextJobStatus = isRetryable ? "pending-retry" : "failed";
    const nextAttempts =
      isRetryable && err.code === "CIRCUIT_OPEN" ? prevAttempts : prevAttempts + 1;

    await ArticleModel.updateOne(
      { _id: doc._id },
      {
        $set: {
          [`translations.${targetLang}.jobStatus`]: nextJobStatus,
          [`translations.${targetLang}.jobError`]: safeMsg,
          [`translations.${targetLang}.lastAttemptAt`]: now,
          [`translations.${targetLang}.jobAttempts`]: nextAttempts,
          "translationJob.status": nextJobStatus,
          "translationJob.sourceLang": sourceLang,
          "translationJob.targetLang": targetLang,
          "translationJob.sourceHash": sourceHash,
          "translationJob.lastError": safeMsg,
          "translationJob.attempts": nextAttempts,
        },
      }
    );

    await recordTranslationAuditEntry({
      actor: options?.actor,
      action: "update",
      targetType: "article",
      targetId: doc._id.toString(),
      summary: `Auto-translation ${nextJobStatus === "pending-retry" ? "deferred (pending-retry)" : "failed"} (${sourceLang} -> ${targetLang}): ${safeMsg}`,
      meta: {
        trigger: options?.trigger ?? "publish",
        sourceLang,
        targetLang,
        status: nextJobStatus,
        error: safeMsg,
      },
    });

    return { status: nextJobStatus, sourceLang, targetLang, reason: safeMsg };
  }
}

export function scheduleBackgroundTranslation(task: () => Promise<unknown>): void {
  const runner = () => {
    void task().catch((err) => {
      if (process.env.NODE_ENV !== "test") {
        console.error("[translation:background]", err instanceof Error ? err.message : String(err));
      }
    });
  };
  try {
    after(runner);
  } catch {
    // Outside Next.js HTTP request scope: run detached in dev/prod, avoid dangling DB handles in Vitest.
    if (process.env.NODE_ENV !== "test") {
      runner();
    }
  }
}

export async function retryPendingOrFailedTranslations(limit = 10): Promise<{
  checked: number;
  succeeded: number;
  pendingRetry: number;
  failed: number;
  skipped: number;
}> {
  await connectToDatabase();
  const provider = getTranslationProvider();
  if (!provider.isConfigured()) {
    return { checked: 0, succeeded: 0, pendingRetry: 0, failed: 0, skipped: 0 };
  }
  if (provider.name === "free" && getFreeProviderCircuitState().isOpen) {
    return { checked: 0, succeeded: 0, pendingRetry: 0, failed: 0, skipped: 0 };
  }

  const candidates = await ArticleModel.find({
    status: { $in: ["published", "scheduled"] },
    "translationJob.status": { $in: ["pending", "pending-retry", "failed"] },
    "translationJob.attempts": { $lt: 5 },
  })
    .sort({ updatedAt: -1 })
    .limit(Math.max(1, Math.min(25, limit)))
    .select("_id")
    .lean();

  let succeeded = 0;
  let pendingRetry = 0;
  let failed = 0;
  let skipped = 0;

  for (const row of candidates) {
    const res = await runArticleTranslationById(row._id.toString(), { trigger: "cron" });
    if (res.status === "done") succeeded += 1;
    else if (res.status === "pending-retry") {
      pendingRetry += 1;
      if (provider.name === "free" && getFreeProviderCircuitState().isOpen) {
        break;
      }
    } else if (res.status === "failed") failed += 1;
    else skipped += 1;
  }

  return {
    checked: candidates.length,
    succeeded,
    pendingRetry,
    failed,
    skipped,
  };
}

export async function markArticleTranslationReviewed(
  actor: UserDto,
  articleId: string,
  lang: TranslationLocale
) {
  await connectToDatabase();
  const doc = await ArticleModel.findById(articleId);
  if (!doc) throw new Error("Article not found.");
  const now = new Date();
  doc.set(`translations.${lang}.reviewed`, true);
  doc.set(`translations.${lang}.reviewedAt`, now);
  await doc.save();

  await recordTranslationAuditEntry({
    actor,
    action: "update",
    targetType: "article",
    targetId: doc._id.toString(),
    summary: `Marked ${lang.toUpperCase()} translation of "${doc.title}" as reviewed`,
    meta: { lang },
  });
  invalidateContentTags({ slug: doc.slug, category: doc.category, tags: doc.tags });
  return { ok: true, lang, reviewed: true, reviewedAt: now.toISOString() };
}
