import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { deriveImageAltText } from "@/lib/editorial";
import type { UserDto } from "@/server/auth/session";
import { validateImageUpload } from "@/server/auth/security";
import { connectToDatabase } from "@/server/db/connect";
import {
  ArticleModel,
  CategoryModel,
  EnquiryModel,
  MediaModel,
  SettingModel,
  UserModel,
} from "@/server/models";
import { recordAuditLog } from "@/server/services/audit.service";
import { invalidateContentTags } from "@/server/services/revalidate";
import {
  getStorageProvider,
  resolveUploadRoot,
  type ImageAssetKind,
} from "@/server/services/storage";
import {
  bulkEnquiryActionSchema,
  createPublicEnquirySchema,
  siteSettingsSchema,
  updateEnquirySchema,
  updateMediaSchema,
} from "@/server/validation/cms.schemas";

export async function listAdminEnquiries(params?: {
  status?: "all" | "new" | "in_progress" | "resolved";
  search?: string;
  page?: number;
  limit?: number;
}) {
  await connectToDatabase();
  const filter: Record<string, unknown> = {};
  if (params?.status && params.status !== "all") {
    filter.status = params.status;
  }
  if (params?.search?.trim()) {
    const escaped = params.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(escaped, "i");
    filter.$or = [{ name: rx }, { email: rx }, { subject: rx }, { message: rx }];
  }

  const page = Math.max(1, params?.page ?? 1);
  const limit = Math.min(50, Math.max(1, params?.limit ?? 10));

  const [items, totalFiltered, allCount, newCount, inProgressCount, resolvedCount] =
    await Promise.all([
      EnquiryModel.find(filter)
        .sort({ receivedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      EnquiryModel.countDocuments(filter),
      EnquiryModel.countDocuments(),
      EnquiryModel.countDocuments({ status: "new" }),
      EnquiryModel.countDocuments({ status: "in_progress" }),
      EnquiryModel.countDocuments({ status: "resolved" }),
    ]);

  return {
    items: items.map((e) => ({
      id: e._id.toString(),
      name: e.name,
      email: e.email,
      subject: e.subject,
      message: e.message,
      category: e.category,
      status: e.status,
      receivedAt: new Date(e.receivedAt).toISOString(),
      notes: e.notes || "",
    })),
    total: totalFiltered,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(totalFiltered / limit)),
    stats: {
      total: allCount,
      newCount,
      inProgressCount,
      resolvedCount,
    },
  };
}

export async function createPublicEnquiry(rawInput: unknown) {
  await connectToDatabase();
  const parsed = createPublicEnquirySchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid submission.");
  }
  // Quietly succeed on honeypot spam submissions without writing to DB
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return { accepted: true, spamFiltered: true };
  }

  const created = await EnquiryModel.create({
    name: parsed.data.name,
    email: parsed.data.email,
    subject: parsed.data.subject,
    message: parsed.data.message,
    category: parsed.data.category,
    status: "new",
    receivedAt: new Date(),
  });
  return { accepted: true, id: created._id.toString() };
}

export async function updateAdminEnquiry(actor: UserDto, enquiryId: string, rawInput: unknown) {
  await connectToDatabase();
  const parsed = updateEnquirySchema.safeParse(rawInput);
  if (!parsed.success)
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid enquiry update.");

  const existing = await EnquiryModel.findById(enquiryId);
  if (!existing) throw new Error("Enquiry not found.");

  if (parsed.data.status !== undefined) existing.status = parsed.data.status;
  if (parsed.data.notes !== undefined) existing.notes = parsed.data.notes;
  await existing.save();

  await recordAuditLog({
    actor,
    action: "update",
    targetType: "enquiry",
    targetId: existing._id.toString(),
    summary: `Enquiry "${existing.subject}" -> ${existing.status}`,
  });
  return { id: existing._id.toString(), status: existing.status, notes: existing.notes };
}

export async function bulkAdminEnquiries(actor: UserDto, rawInput: unknown) {
  await connectToDatabase();
  const parsed = bulkEnquiryActionSchema.safeParse(rawInput);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid bulk payload.");

  const { ids, action } = parsed.data;
  if (action === "delete") {
    await EnquiryModel.deleteMany({ _id: { $in: ids } });
  } else {
    const status = action === "resolve" ? "resolved" : "in_progress";
    await EnquiryModel.updateMany({ _id: { $in: ids } }, { $set: { status } });
  }

  await recordAuditLog({
    actor,
    action: action === "delete" ? "delete" : "update",
    targetType: "enquiry",
    targetId: ids.join(","),
    summary: `Bulk ${action} on ${ids.length} enquiry(s)`,
  });
  return { ok: true };
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export async function exportEnquiriesCsv(): Promise<string> {
  await connectToDatabase();
  const items = await EnquiryModel.find().sort({ receivedAt: -1 }).limit(1000).lean();
  const header = [
    "ID",
    "Name",
    "Email",
    "Category",
    "Status",
    "Subject",
    "Message",
    "Notes",
    "ReceivedAt",
  ];
  const rows = items.map((e) =>
    [
      e._id.toString(),
      e.name,
      e.email,
      e.category,
      e.status,
      e.subject,
      e.message,
      e.notes || "",
      new Date(e.receivedAt).toISOString(),
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  return [header.join(","), ...rows].join("\r\n");
}

async function getReferencedMediaContext() {
  const [articles, categories, users, settings] = await Promise.all([
    ArticleModel.find(
      {},
      {
        "heroImage.src": 1,
        "thumbnail.src": 1,
        "seo.ogImage": 1,
        body: 1,
        bodyHi: 1,
        "translations.hi.body": 1,
      }
    ).lean(),
    CategoryModel.find({ coverImage: { $ne: "" } }, { coverImage: 1 }).lean(),
    UserModel.find({ avatar: { $ne: "" } }, { avatar: 1 }).lean(),
    SettingModel.find({}).lean(),
  ]);

  const exactUrls = new Set<string>();
  const bodyBlobs: string[] = [];

  for (const a of articles) {
    if (a.heroImage?.src) exactUrls.add(a.heroImage.src);
    if (a.thumbnail?.src) exactUrls.add(a.thumbnail.src);
    if (a.seo?.ogImage) exactUrls.add(a.seo.ogImage);
    if (typeof a.body === "string" && a.body) bodyBlobs.push(a.body);
    if (typeof a.bodyHi === "string" && a.bodyHi) bodyBlobs.push(a.bodyHi);
    const hiBody = (a as { translations?: { hi?: { body?: string } } }).translations?.hi?.body;
    if (typeof hiBody === "string" && hiBody) bodyBlobs.push(hiBody);
  }
  for (const c of categories) {
    if (c.coverImage) exactUrls.add(c.coverImage);
  }
  for (const u of users) {
    if (u.avatar) exactUrls.add(u.avatar);
  }
  const settingsBlob = JSON.stringify(settings.map((s) => s.value ?? null));
  const combinedBodies = bodyBlobs.join("\n");

  const isReferenced = (media: { url: string; secure_url?: string; public_id?: string }) => {
    const candidates = [media.url, media.secure_url].filter((v): v is string => Boolean(v));
    for (const candidate of candidates) {
      if (exactUrls.has(candidate)) return true;
      if (combinedBodies.includes(candidate)) return true;
      if (settingsBlob.includes(candidate)) return true;
    }
    if (media.public_id) {
      for (const u of exactUrls) {
        if (u.includes(media.public_id)) return true;
      }
      if (combinedBodies.includes(media.public_id)) return true;
      if (settingsBlob.includes(media.public_id)) return true;
    }
    return false;
  };

  return { isReferenced };
}

export async function listMediaLibrary(
  page = 1,
  limit = 24,
  search?: string,
  filterMode: "all" | "unused" = "all"
) {
  await connectToDatabase();
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(60, Math.max(1, limit));
  const filter: Record<string, unknown> = {};
  if (search?.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(escaped, "i");
    filter.$or = [{ filename: rx }, { alt: rx }, { caption: rx }, { credit: rx }];
  }

  const [{ isReferenced }, storageAgg, allMediaRefs] = await Promise.all([
    getReferencedMediaContext(),
    MediaModel.aggregate<{ totalBytes: number }>([
      {
        $group: {
          _id: null,
          totalBytes: {
            $sum: { $cond: [{ $gt: ["$bytes", 0] }, "$bytes", "$size"] },
          },
        },
      },
    ]),
    MediaModel.find({}, { _id: 1, url: 1, secure_url: 1, public_id: 1 }).lean(),
  ]);

  const unusedIds = allMediaRefs
    .filter((m) => !isReferenced({ url: m.url, secure_url: m.secure_url, public_id: m.public_id }))
    .map((m) => m._id);
  const unusedIdSet = new Set(unusedIds.map((id) => id.toString()));

  if (filterMode === "unused") {
    filter._id = { $in: unusedIds };
  }

  const [items, total] = await Promise.all([
    MediaModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .populate("uploadedBy", "name email")
      .lean(),
    MediaModel.countDocuments(filter),
  ]);

  return {
    items: items.map((m) => {
      const uploader = m.uploadedBy as unknown as { name?: string } | undefined;
      return {
        id: m._id.toString(),
        url: m.url,
        secure_url: m.secure_url || m.url,
        public_id: m.public_id || "",
        avifUrl: m.avifUrl,
        thumbUrl: m.thumbUrl,
        blurDataURL: m.blurDataURL,
        filename: m.filename,
        mime: m.mime,
        format: m.format || (m.mime === "image/png" ? "png" : "webp"),
        size: m.bytes || m.size,
        bytes: m.bytes || m.size,
        width: m.width,
        height: m.height,
        kind: m.kind || "general",
        alt: m.alt,
        caption: m.caption || "",
        credit: m.credit || "",
        inUse: !unusedIdSet.has(m._id.toString()),
        uploadedBy: uploader?.name || "Staff",
        createdAt: m.createdAt
          ? new Date(m.createdAt as string | Date).toISOString()
          : new Date().toISOString(),
      };
    }),
    total,
    unusedCount: unusedIds.length,
    totalStorageBytes: storageAgg[0]?.totalBytes ?? 0,
    page: safePage,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function uploadMediaAsset(
  actor: UserDto,
  fileBuffer: Buffer,
  filename: string,
  declaredMime: string,
  altText = "",
  options?: { kind?: ImageAssetKind; caption?: string; credit?: string }
) {
  await connectToDatabase();
  const validation = validateImageUpload(fileBuffer, declaredMime);
  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  const kind: ImageAssetKind = options?.kind ?? "general";
  const storage = getStorageProvider();
  const sourceHash = crypto.createHash("sha256").update(fileBuffer).digest("hex");

  const isUrlCompatibleWithProvider = (candidateUrl: string): boolean => {
    if (!candidateUrl) return false;
    if (storage.name === "cloudinary") return candidateUrl.includes("res.cloudinary.com");
    if (storage.name === "blob") return candidateUrl.includes("blob.vercel-storage.com");
    if (storage.name === "r2") return /^https?:\/\//i.test(candidateUrl);
    if (storage.name === "local" && candidateUrl.startsWith("/uploads/")) {
      const rel = candidateUrl.replace(/^\/uploads\//, "");
      const diskPath = path.join(resolveUploadRoot(), rel);
      return fs.existsSync(diskPath);
    }
    return false;
  };

  const existingCandidates = await MediaModel.find({ hash: sourceHash }).lean();
  const reusable = existingCandidates.find((candidate) => {
    if (!isUrlCompatibleWithProvider(candidate.secure_url || candidate.url)) return false;
    const candidateKind = candidate.kind || "general";
    if (kind === "avatar") return candidateKind === "avatar";
    if (candidateKind === "avatar") return false;
    if (kind === "cover") return candidateKind === "cover" || (candidate.width ?? 0) >= 1200;
    return true;
  });

  if (reusable) {
    return {
      id: reusable._id.toString(),
      url: reusable.url,
      secure_url: reusable.secure_url || reusable.url,
      public_id: reusable.public_id || "",
      avifUrl: reusable.avifUrl,
      thumbUrl: reusable.thumbUrl,
      blurDataURL: reusable.blurDataURL,
      filename: reusable.filename,
      format: reusable.format || "webp",
      width: reusable.width,
      height: reusable.height,
      alt: reusable.alt,
      caption: reusable.caption || "",
      credit: reusable.credit || "",
      size: reusable.bytes || reusable.size,
      bytes: reusable.bytes || reusable.size,
      deduplicated: true,
    };
  }

  const stored = await storage.saveImage(fileBuffer, filename, { kind });

  const created = await MediaModel.create({
    url: stored.url,
    secure_url: stored.secureUrl || stored.url,
    public_id: stored.publicId || "",
    avifUrl: stored.avifUrl,
    thumbUrl: stored.thumbUrl,
    blurDataURL: stored.blurDataURL,
    filename,
    mime: stored.mime,
    format: stored.format || (stored.mime === "image/png" ? "png" : "webp"),
    size: stored.size,
    bytes: stored.bytes ?? stored.size,
    width: stored.width,
    height: stored.height,
    hash: sourceHash,
    kind,
    alt: deriveImageAltText({
      caption: options?.caption,
      headline: altText,
      fallback: "Editorial media asset",
    }),
    caption: options?.caption?.trim() || "",
    credit: options?.credit?.trim() || "",
    uploadedBy: actor.id,
  });

  await recordAuditLog({
    actor,
    action: "media",
    targetType: "media",
    targetId: created._id.toString(),
    summary: `Uploaded media "${filename}" (${stored.url})`,
  });

  return {
    id: created._id.toString(),
    url: created.url,
    secure_url: created.secure_url || created.url,
    public_id: created.public_id || "",
    avifUrl: created.avifUrl,
    thumbUrl: created.thumbUrl,
    blurDataURL: created.blurDataURL,
    filename: created.filename,
    format: created.format || "webp",
    width: created.width,
    height: created.height,
    alt: created.alt,
    caption: created.caption || "",
    credit: created.credit || "",
    size: created.bytes || created.size,
    bytes: created.bytes || created.size,
    deduplicated: false,
  };
}

export async function updateMediaAltText(actor: UserDto, mediaId: string, rawInput: unknown) {
  await connectToDatabase();
  const parsed = updateMediaSchema.safeParse(rawInput);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid alt text.");

  const doc = await MediaModel.findByIdAndUpdate(
    mediaId,
    { $set: { alt: parsed.data.alt } },
    { returnDocument: "after" }
  );
  if (!doc) throw new Error("Media asset not found.");
  await recordAuditLog({
    actor,
    action: "media",
    targetType: "media",
    targetId: doc._id.toString(),
    summary: `Updated alt text on "${doc.filename}"`,
  });
  return { id: doc._id.toString(), alt: doc.alt };
}

export async function deleteMediaSafely(actor: UserDto, mediaId: string) {
  await connectToDatabase();
  const media = await MediaModel.findById(mediaId);
  if (!media) throw new Error("Media asset not found.");

  const { isReferenced } = await getReferencedMediaContext();
  if (
    isReferenced({
      url: media.url,
      secure_url: media.secure_url,
      public_id: media.public_id,
    })
  ) {
    throw new Error(
      "Cannot delete this image because it is currently used by an article, author, category, or site setting."
    );
  }

  const storage = getStorageProvider();
  await storage.deleteImage(media.url, media.public_id || undefined);
  await MediaModel.deleteOne({ _id: media._id });

  await recordAuditLog({
    actor,
    action: "delete",
    targetType: "media",
    targetId: mediaId,
    summary: `Deleted media "${media.filename}"`,
  });
  return { ok: true };
}

export async function bulkDeleteUnusedMedia(actor: UserDto, mediaIds?: string[]) {
  await connectToDatabase();
  const { isReferenced } = await getReferencedMediaContext();
  const query = mediaIds && mediaIds.length > 0 ? { _id: { $in: mediaIds } } : {};
  const docs = await MediaModel.find(query);
  const storage = getStorageProvider();

  let deleted = 0;
  let skippedInUse = 0;
  const errors: string[] = [];

  for (const media of docs) {
    if (
      isReferenced({
        url: media.url,
        secure_url: media.secure_url,
        public_id: media.public_id,
      })
    ) {
      skippedInUse += 1;
      continue;
    }
    try {
      await storage.deleteImage(media.url, media.public_id || undefined);
      await MediaModel.deleteOne({ _id: media._id });
      deleted += 1;
    } catch (err) {
      errors.push(`${media.filename}: ${err instanceof Error ? err.message : "Delete failed"}`);
    }
  }

  if (deleted > 0) {
    await recordAuditLog({
      actor,
      action: "delete",
      targetType: "media",
      targetId: "bulk",
      summary: `Bulk deleted ${deleted} unused media asset(s)`,
    });
  }

  return { ok: true, deleted, skippedInUse, errors };
}

import type { SiteSettingsDto } from "@/types/settings";
export type { SiteSettingsDto };

export const DEFAULT_SITE_SETTINGS: SiteSettingsDto = {
  siteName: "Khabar By GenZ",
  tagline: "Fresh facts. Real voices. Youth-first journalism.",
  contactEmail: "hello@khabarbygenz.com",
  featuredCount: 4,
  logoLightUrl: "/brand/khabar-by-genz-logo.png",
  logoDarkUrl: "/brand/khabar-by-genz-logo.png",
  faviconUrl: "/brand/logo-app-icon.png",
  subscribeText: "Subscribe now",
  subscribeUrl: "/contact",
  defaultWeatherCity: "Mohali",
  defaultWeatherLat: 30.7046,
  defaultWeatherLon: 76.7179,
  defaultLanguage: "en" as const,
  analyticsId: "",
  maintenanceMode: false,
  announcementBanner: { enabled: false, text: "", href: "" },
  navItems: [],
  footerLinks: [],
  defaultSeo: {
    title: "Khabar By GenZ — Youth-First Indian News & Culture",
    description:
      "Independent youth journalism covering Indian politics, startups, social change, personal finance, heritage, and sports.",
    ogImage: "",
  },
  socialLinks: {
    youtube: "",
    instagram: "",
    facebook: "",
    x: "",
    linkedin: "",
  },
  translation: {
    enabled: true,
    monthlyCharBudget: 2_000_000,
    indexAutoTranslated: false,
    glossary: ["Khabar By GenZ", "GenZ"],
  },
};

export async function getSiteSettings(): Promise<SiteSettingsDto> {
  await connectToDatabase();
  const doc = await SettingModel.findOne({ key: "site" }).lean();
  const raw = (doc?.value as Record<string, unknown> | undefined) ?? {};
  const rawTranslation = (raw.translation as Record<string, unknown> | undefined) ?? {};
  const rawEmail = typeof raw.contactEmail === "string" ? raw.contactEmail.trim() : "";
  const rawLightLogo = typeof raw.logoLightUrl === "string" ? raw.logoLightUrl.trim() : "";
  const rawDarkLogo = typeof raw.logoDarkUrl === "string" ? raw.logoDarkUrl.trim() : "";
  return {
    ...DEFAULT_SITE_SETTINGS,
    ...raw,
    contactEmail:
      !rawEmail || rawEmail.toLowerCase() === "contact@khabarbygenz.in"
        ? DEFAULT_SITE_SETTINGS.contactEmail
        : rawEmail,
    logoLightUrl:
      !rawLightLogo || /^\/brand\/logo-(horizontal|primary)\.png/i.test(rawLightLogo)
        ? DEFAULT_SITE_SETTINGS.logoLightUrl
        : rawLightLogo,
    logoDarkUrl:
      !rawDarkLogo || /^\/brand\/logo-(horizontal|primary)\.png/i.test(rawDarkLogo)
        ? DEFAULT_SITE_SETTINGS.logoDarkUrl
        : rawDarkLogo,
    defaultLanguage: raw.defaultLanguage === "hi" ? "hi" : "en",
    navItems: Array.isArray(raw.navItems) ? raw.navItems : DEFAULT_SITE_SETTINGS.navItems,
    footerLinks: Array.isArray(raw.footerLinks)
      ? raw.footerLinks
      : DEFAULT_SITE_SETTINGS.footerLinks,
    announcementBanner: {
      ...DEFAULT_SITE_SETTINGS.announcementBanner,
      ...((raw.announcementBanner as Record<string, unknown> | undefined) ?? {}),
    },
    defaultSeo: {
      ...DEFAULT_SITE_SETTINGS.defaultSeo,
      ...((raw.defaultSeo as Record<string, unknown> | undefined) ?? {}),
    },
    socialLinks: {
      ...DEFAULT_SITE_SETTINGS.socialLinks,
      ...((raw.socialLinks as Record<string, unknown> | undefined) ?? {}),
    },
    translation: {
      enabled:
        typeof rawTranslation.enabled === "boolean"
          ? rawTranslation.enabled
          : DEFAULT_SITE_SETTINGS.translation!.enabled,
      monthlyCharBudget:
        typeof rawTranslation.monthlyCharBudget === "number" &&
        rawTranslation.monthlyCharBudget >= 10_000
          ? rawTranslation.monthlyCharBudget
          : DEFAULT_SITE_SETTINGS.translation!.monthlyCharBudget,
      indexAutoTranslated:
        typeof rawTranslation.indexAutoTranslated === "boolean"
          ? rawTranslation.indexAutoTranslated
          : DEFAULT_SITE_SETTINGS.translation!.indexAutoTranslated,
      glossary: Array.isArray(rawTranslation.glossary)
        ? rawTranslation.glossary.map(String).filter(Boolean)
        : DEFAULT_SITE_SETTINGS.translation!.glossary,
    },
  };
}

export async function updateSiteSettings(actor: UserDto, rawInput: unknown) {
  await connectToDatabase();
  const parsed = siteSettingsSchema.safeParse(rawInput);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid settings.");

  await SettingModel.updateOne(
    { key: "site" },
    { $set: { key: "site", value: parsed.data } },
    { upsert: true }
  );

  await recordAuditLog({
    actor,
    action: "settings",
    targetType: "setting",
    targetId: "site",
    summary: `Updated global site settings`,
  });
  invalidateContentTags({});
  return parsed.data;
}
