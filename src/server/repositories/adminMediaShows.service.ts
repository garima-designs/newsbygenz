import type { UserDto } from "@/server/auth/session";
import { connectToDatabase } from "@/server/db/connect";
import { AuditLogModel, ShowModel, VideoModel } from "@/server/models";
import { recordAuditLog } from "@/server/services/audit.service";
import { invalidateContentTags } from "@/server/services/revalidate";
import { showInputSchema, videoInputSchema } from "@/server/validation/cms.schemas";

export async function listAdminShows() {
  await connectToDatabase();
  const docs = await ShowModel.find().sort({ order: 1, title: 1 }).lean();
  return {
    items: docs.map((s) => ({
      id: s._id.toString(),
      slug: s.slug,
      title: s.title,
      titleHi: s.titleHi || "",
      coverImage: s.coverImage || "",
      gradient: s.gradient,
      order: s.order,
      link: s.link || "",
      published: s.published !== false,
      showOnHomepage: s.showOnHomepage !== false,
      isSample: s.isSample === true,
    })),
  };
}

export async function createOrUpdateShow(actor: UserDto, rawInput: unknown, showId?: string) {
  await connectToDatabase();
  const parsed = showInputSchema.safeParse(rawInput);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid show data.");
  const data = parsed.data;

  if (showId) {
    const existing = await ShowModel.findById(showId);
    if (!existing) throw new Error("Show not found.");
    if (data.slug !== existing.slug && (await ShowModel.exists({ slug: data.slug }))) {
      throw new Error(`Slug "${data.slug}" is already used by another show.`);
    }
    Object.assign(existing, data);
    await existing.save();
    await recordAuditLog({
      actor,
      action: "update",
      targetType: "show",
      targetId: showId,
      summary: `Updated show "${existing.title}"`,
    });
    invalidateContentTags({ tags: ["shows"] });
    return { id: existing._id.toString(), slug: existing.slug };
  }

  if (await ShowModel.exists({ slug: data.slug })) {
    throw new Error(`Show slug "${data.slug}" already exists.`);
  }
  const created = await ShowModel.create({ ...data, createdBy: actor.id });
  await recordAuditLog({
    actor,
    action: "create",
    targetType: "show",
    targetId: created._id.toString(),
    summary: `Created show "${created.title}"`,
  });
  invalidateContentTags({ tags: ["shows"] });
  return { id: created._id.toString(), slug: created.slug };
}

export async function deleteAdminShow(actor: UserDto, showId: string) {
  await connectToDatabase();
  const existing = await ShowModel.findById(showId);
  if (!existing) throw new Error("Show not found.");
  await ShowModel.deleteOne({ _id: existing._id });
  await recordAuditLog({
    actor,
    action: "delete",
    targetType: "show",
    targetId: showId,
    summary: `Deleted show "${existing.title}"`,
  });
  invalidateContentTags({ tags: ["shows"] });
  return { ok: true };
}

export async function listAdminVideos() {
  await connectToDatabase();
  const docs = await VideoModel.find().sort({ order: 1, title: 1 }).lean();
  return {
    items: docs.map((v) => ({
      id: v._id.toString(),
      slug: v.slug,
      title: v.title,
      titleHi: v.titleHi || "",
      tag: v.tag,
      tagHi: v.tagHi || "",
      thumbnail: v.thumbnail,
      youtubeUrl: v.youtubeUrl,
      durationLabel: v.durationLabel || "",
      order: v.order ?? 0,
      published: v.published !== false,
      showOnHomepage: v.showOnHomepage !== false,
      isSample: v.isSample === true,
    })),
  };
}

export async function createOrUpdateVideo(actor: UserDto, rawInput: unknown, videoId?: string) {
  await connectToDatabase();
  const parsed = videoInputSchema.safeParse(rawInput);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid video data.");
  const data = parsed.data;

  if (videoId) {
    const existing = await VideoModel.findById(videoId);
    if (!existing) throw new Error("Video not found.");
    if (data.slug !== existing.slug && (await VideoModel.exists({ slug: data.slug }))) {
      throw new Error(`Slug "${data.slug}" is already used by another video.`);
    }
    Object.assign(existing, data);
    await existing.save();
    await recordAuditLog({
      actor,
      action: "update",
      targetType: "video",
      targetId: videoId,
      summary: `Updated original video "${existing.title}"`,
    });
    invalidateContentTags({ tags: ["originals"] });
    return { id: existing._id.toString(), slug: existing.slug };
  }

  if (await VideoModel.exists({ slug: data.slug })) {
    throw new Error(`Video slug "${data.slug}" already exists.`);
  }
  const created = await VideoModel.create({ ...data, createdBy: actor.id });
  await recordAuditLog({
    actor,
    action: "create",
    targetType: "video",
    targetId: created._id.toString(),
    summary: `Created original video "${created.title}"`,
  });
  invalidateContentTags({ tags: ["originals"] });
  return { id: created._id.toString(), slug: created.slug };
}

export async function deleteAdminVideo(actor: UserDto, videoId: string) {
  await connectToDatabase();
  const existing = await VideoModel.findById(videoId);
  if (!existing) throw new Error("Video not found.");
  await VideoModel.deleteOne({ _id: existing._id });
  await recordAuditLog({
    actor,
    action: "delete",
    targetType: "video",
    targetId: videoId,
    summary: `Deleted original video "${existing.title}"`,
  });
  invalidateContentTags({ tags: ["originals"] });
  return { ok: true };
}

export async function deleteAllSampleContent(actor: UserDto) {
  await connectToDatabase();
  const [showsRes, videosRes] = await Promise.all([
    ShowModel.deleteMany({ isSample: true }),
    VideoModel.deleteMany({ isSample: true }),
  ]);
  const deletedShows = showsRes.deletedCount ?? 0;
  const deletedVideos = videosRes.deletedCount ?? 0;

  if (deletedShows > 0 || deletedVideos > 0) {
    await recordAuditLog({
      actor,
      action: "delete",
      targetType: "show",
      targetId: "sample-content",
      summary: `Deleted ${deletedShows} test show(s) and ${deletedVideos} test video(s)`,
    });
    invalidateContentTags({ tags: ["shows", "originals"] });
  }

  return { ok: true, deletedShows, deletedVideos };
}

export async function listAdminAuditLogs(params?: {
  action?: string;
  targetType?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  await connectToDatabase();
  const filter: Record<string, unknown> = {};
  if (params?.action && params.action !== "all") filter.action = params.action;
  if (params?.targetType && params.targetType !== "all") filter.targetType = params.targetType;
  if (params?.search?.trim()) {
    const escaped = params.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(escaped, "i");
    filter.$or = [{ actorEmail: rx }, { summary: rx }, { targetId: rx }];
  }

  const page = Math.max(1, params?.page ?? 1);
  const limit = Math.min(50, Math.max(1, params?.limit ?? 20));

  const [items, total] = await Promise.all([
    AuditLogModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditLogModel.countDocuments(filter),
  ]);

  return {
    items: items.map((l) => ({
      id: l._id.toString(),
      actorEmail: l.actorEmail,
      action: l.action,
      targetType: l.targetType,
      targetId: l.targetId,
      summary: l.summary,
      createdAt: l.createdAt ? new Date(l.createdAt as string | Date).toISOString() : "",
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
