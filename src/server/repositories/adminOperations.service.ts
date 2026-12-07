import type { UserDto } from "@/server/auth/session";
import { validateImageUpload } from "@/server/auth/security";
import { connectToDatabase } from "@/server/db/connect";
import {
  ArticleModel,
  CategoryModel,
  EnquiryModel,
  MediaModel,
  SettingModel,
} from "@/server/models";
import { recordAuditLog } from "@/server/services/audit.service";
import { getStorageProvider } from "@/server/services/storage";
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

export async function listMediaLibrary(page = 1, limit = 24) {
  await connectToDatabase();
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(60, Math.max(1, limit));

  const [items, total] = await Promise.all([
    MediaModel.find()
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .populate("uploadedBy", "name email")
      .lean(),
    MediaModel.countDocuments(),
  ]);

  return {
    items: items.map((m) => {
      const uploader = m.uploadedBy as unknown as { name?: string } | undefined;
      return {
        id: m._id.toString(),
        url: m.url,
        avifUrl: m.avifUrl,
        thumbUrl: m.thumbUrl,
        blurDataURL: m.blurDataURL,
        filename: m.filename,
        mime: m.mime,
        size: m.size,
        width: m.width,
        height: m.height,
        alt: m.alt,
        uploadedBy: uploader?.name || "Staff",
        createdAt: m.createdAt
          ? new Date(m.createdAt as string | Date).toISOString()
          : new Date().toISOString(),
      };
    }),
    total,
    page: safePage,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function uploadMediaAsset(
  actor: UserDto,
  fileBuffer: Buffer,
  filename: string,
  declaredMime: string,
  altText = ""
) {
  await connectToDatabase();
  const validation = validateImageUpload(fileBuffer, declaredMime);
  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  const storage = getStorageProvider();
  const stored = await storage.saveImage(fileBuffer, filename);

  const created = await MediaModel.create({
    url: stored.url,
    avifUrl: stored.avifUrl,
    thumbUrl: stored.thumbUrl,
    blurDataURL: stored.blurDataURL,
    filename,
    mime: stored.mime,
    size: stored.size,
    width: stored.width,
    height: stored.height,
    alt: altText.trim() || filename.replace(/\.[^.]+$/, ""),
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
    avifUrl: created.avifUrl,
    thumbUrl: created.thumbUrl,
    blurDataURL: created.blurDataURL,
    filename: created.filename,
    width: created.width,
    height: created.height,
    alt: created.alt,
    size: created.size,
  };
}

export async function updateMediaAltText(actor: UserDto, mediaId: string, rawInput: unknown) {
  await connectToDatabase();
  const parsed = updateMediaSchema.safeParse(rawInput);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid alt text.");

  const doc = await MediaModel.findByIdAndUpdate(
    mediaId,
    { $set: { alt: parsed.data.alt } },
    { new: true }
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

  const escapedUrl = media.url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const [usedInArticle, usedInCategory] = await Promise.all([
    ArticleModel.exists({
      $or: [
        { "heroImage.src": media.url },
        { "thumbnail.src": media.url },
        { "seo.ogImage": media.url },
        { body: new RegExp(escapedUrl) },
      ],
    }),
    CategoryModel.exists({ coverImage: media.url }),
  ]);

  if (usedInArticle || usedInCategory) {
    throw new Error(
      "Cannot delete this image because it is currently referenced by an article or category."
    );
  }

  const storage = getStorageProvider();
  await storage.deleteImage(media.url);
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

export async function getSiteSettings() {
  await connectToDatabase();
  const doc = await SettingModel.findOne({ key: "site" }).lean();
  return (
    (doc?.value as Record<string, unknown> | undefined) ?? {
      siteName: "Khabar By GenZ",
      tagline: "Fresh facts. Real voices. Youth-first journalism.",
      contactEmail: "contact@khabarbygenz.in",
      featuredCount: 4,
      defaultSeo: {
        title: "Khabar By GenZ — Youth-First Indian News & Culture",
        description:
          "Independent youth journalism covering Indian politics, startups, social change, personal finance, heritage, and sports.",
      },
      socialLinks: {
        youtube: "https://www.youtube.com/@khabarbygenz",
        instagram: "",
        facebook: "",
        x: "",
        linkedin: "",
      },
    }
  );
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
  return parsed.data;
}
