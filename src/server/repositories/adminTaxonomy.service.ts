import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { slugify } from "@/lib/editorial";
import { ApiAuthError } from "@/server/auth/guards";
import { toUserDto, type UserDto } from "@/server/auth/session";
import { connectToDatabase, withDatabaseRetry } from "@/server/db/connect";
import {
  ArticleModel,
  AuditLogModel,
  CategoryModel,
  MediaModel,
  TagModel,
  UserModel,
} from "@/server/models";
import { recordAuditLog } from "@/server/services/audit.service";
import { invalidateContentTags } from "@/server/services/revalidate";
import {
  consumeTranslationBudget,
  getTranslationProvider,
  scheduleBackgroundTranslation,
  translateTaxonomyAndAuthorIfEmpty,
} from "@/server/services/translation";
import { getSiteSettings } from "./adminOperations.service";
import {
  categoryInputSchema,
  createUserSchema,
  mergeTagsSchema,
  reorderCategoriesSchema,
  tagInputSchema,
  updateUserSchema,
} from "@/server/validation/cms.schemas";

export async function listAdminCategories(params?: {
  search?: string;
  status?: "all" | "active" | "inactive";
}) {
  await connectToDatabase();
  const [cats, articleAgg] = await Promise.all([
    CategoryModel.find().sort({ order: 1, label: 1 }).lean(),
    ArticleModel.aggregate([
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 },
          views: { $sum: "$views" },
        },
      },
    ]),
  ]);

  const aggMap = new Map<string, { count: number; views: number }>();
  for (const row of articleAgg) {
    aggMap.set(String(row._id), { count: Number(row.count), views: Number(row.views) });
  }

  const allItems = cats.map((c) => {
    const metrics = aggMap.get(c.slug) ?? { count: 0, views: 0 };
    return {
      id: c._id.toString(),
      slug: c.slug,
      label: c.label,
      labelHi: c.labelHi,
      description: c.description,
      descriptionHi: (c as { descriptionHi?: string }).descriptionHi || "",
      coverImage: c.coverImage,
      status: c.status,
      color: c.color ?? "brand-blue",
      showInNav: c.showInNav !== false,
      showOnHomepage: (c as { showOnHomepage?: boolean }).showOnHomepage !== false,
      legacySlugs: Array.isArray((c as { legacySlugs?: string[] }).legacySlugs)
        ? (c as { legacySlugs?: string[] }).legacySlugs!
        : [],
      order: c.order,
      subTags: c.subTags ?? [],
      articleCount: metrics.count,
      totalViews: metrics.views,
    };
  });

  const q = params?.search?.trim().toLowerCase() ?? "";
  const filtered = allItems.filter((item) => {
    if (params?.status && params.status !== "all" && item.status !== params.status) return false;
    if (q && !item.label.toLowerCase().includes(q) && !item.slug.toLowerCase().includes(q))
      return false;
    return true;
  });

  return {
    items: filtered,
    stats: {
      totalCategories: allItems.length,
      activeCategories: allItems.filter((c) => c.status === "active").length,
      inactiveCategories: allItems.filter((c) => c.status === "inactive").length,
      totalSubcategories: allItems.reduce((sum, c) => sum + c.subTags.length, 0),
      totalArticles: allItems.reduce((sum, c) => sum + c.articleCount, 0),
      totalViews: allItems.reduce((sum, c) => sum + c.totalViews, 0),
    },
  };
}

export async function createOrUpdateCategory(
  actor: UserDto,
  rawInput: unknown,
  categoryId?: string
) {
  await connectToDatabase();
  const parsed = categoryInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid category data.");
  }
  const data = parsed.data;

  if (categoryId) {
    const existing = await CategoryModel.findById(categoryId);
    if (!existing) throw new Error("Category not found.");
    const prevSlug = existing.slug;
    const mergedLegacy = new Set<string>([
      ...((existing as { legacySlugs?: string[] }).legacySlugs ?? []),
      ...(data.legacySlugs ?? []),
    ]);
    if (data.slug !== existing.slug) {
      const conflict = await CategoryModel.exists({ slug: data.slug, _id: { $ne: existing._id } });
      if (conflict) throw new Error(`Slug "${data.slug}" is already used.`);
      mergedLegacy.add(prevSlug);
      mergedLegacy.delete(data.slug);
      await ArticleModel.updateMany({ category: prevSlug }, { $set: { category: data.slug } });
    }
    Object.assign(existing, {
      ...data,
      nameHi: data.labelHi ?? existing.labelHi ?? "",
      legacySlugs: Array.from(mergedLegacy),
    });
    await existing.save();
    if (!existing.descriptionHi?.trim()) {
      scheduleBackgroundTranslation(async () => {
        const s = await getSiteSettings();
        if (s.translation?.enabled !== false && getTranslationProvider().isConfigured()) {
          const used = await translateTaxonomyAndAuthorIfEmpty({
            sourceLang: "en",
            targetLang: "hi",
            categorySlug: existing.slug,
            tagNames: [],
            authorId: "",
            actor,
          });
          if (used > 0)
            await consumeTranslationBudget(used, {
              budget: s.translation?.monthlyCharBudget,
              actor,
            });
        }
      });
    }
    await recordAuditLog({
      actor,
      action: "update",
      targetType: "category",
      targetId: existing._id.toString(),
      summary: `Updated category "${existing.label}"`,
    });
    invalidateContentTags({ category: existing.slug, previousCategory: prevSlug });
    return { id: existing._id.toString(), slug: existing.slug };
  }

  const dup = await CategoryModel.exists({ slug: data.slug });
  if (dup) throw new Error(`Category slug "${data.slug}" already exists.`);
  const created = await CategoryModel.create({
    ...data,
    nameHi: data.labelHi || "",
  });
  if (!created.descriptionHi?.trim()) {
    scheduleBackgroundTranslation(async () => {
      const s = await getSiteSettings();
      if (s.translation?.enabled !== false && getTranslationProvider().isConfigured()) {
        const used = await translateTaxonomyAndAuthorIfEmpty({
          sourceLang: "en",
          targetLang: "hi",
          categorySlug: created.slug,
          tagNames: [],
          authorId: "",
          actor,
        });
        if (used > 0)
          await consumeTranslationBudget(used, { budget: s.translation?.monthlyCharBudget, actor });
      }
    });
  }
  await recordAuditLog({
    actor,
    action: "create",
    targetType: "category",
    targetId: created._id.toString(),
    summary: `Created category "${created.label}"`,
  });
  invalidateContentTags({ category: created.slug });
  return { id: created._id.toString(), slug: created.slug };
}

export async function reorderCategories(actor: UserDto, rawInput: unknown) {
  await connectToDatabase();
  const parsed = reorderCategoriesSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid category order payload.");
  }
  const { orderedIds } = parsed.data;
  await Promise.all(
    orderedIds.map((id, idx) => CategoryModel.updateOne({ _id: id }, { $set: { order: idx + 1 } }))
  );
  await recordAuditLog({
    actor,
    action: "update",
    targetType: "category",
    targetId: orderedIds[0] || "categories",
    summary: `Reordered ${orderedIds.length} categories`,
  });
  invalidateContentTags({ tags: ["categories"] });
  return { ok: true };
}

export async function deleteCategorySafely(
  actor: UserDto,
  categoryId: string,
  reassignToSlug?: string
) {
  await connectToDatabase();
  const category = await CategoryModel.findById(categoryId);
  if (!category) throw new Error("Category not found.");

  const attachedCount = await ArticleModel.countDocuments({ category: category.slug });
  if (attachedCount > 0) {
    if (!reassignToSlug || reassignToSlug === category.slug) {
      throw new Error(
        `Cannot delete "${category.label}" while ${attachedCount} article(s) belong to it. Select a reassignment category first.`
      );
    }
    const target = await CategoryModel.findOne({ slug: reassignToSlug }).lean();
    if (!target) throw new Error("Reassignment category does not exist.");
    await ArticleModel.updateMany({ category: category.slug }, { $set: { category: target.slug } });
  }

  await CategoryModel.deleteOne({ _id: category._id });
  await recordAuditLog({
    actor,
    action: "delete",
    targetType: "category",
    targetId: categoryId,
    summary: `Deleted category "${category.label}"`,
  });
  invalidateContentTags({ category: category.slug, previousCategory: reassignToSlug });
  return { ok: true };
}

export async function listAdminAuthors(params?: {
  search?: string;
  status?: "all" | "active" | "pending" | "inactive";
}) {
  return withDatabaseRetry(async () => {
    const [users, agg] = await Promise.all([
      UserModel.find().sort({ joinedAt: 1, createdAt: 1 }).lean(),
      ArticleModel.aggregate([
        {
          $group: {
            _id: "$author",
            count: { $sum: 1 },
            views: { $sum: "$views" },
            publishedCount: { $sum: { $cond: [{ $eq: ["$status", "published"] }, 1, 0] } },
            draftCount: { $sum: { $cond: [{ $eq: ["$status", "draft"] }, 1, 0] } },
            scheduledCount: { $sum: { $cond: [{ $eq: ["$status", "scheduled"] }, 1, 0] } },
          },
        },
      ]),
    ]);

    const metricsMap = new Map<
      string,
      {
        count: number;
        views: number;
        publishedCount: number;
        draftCount: number;
        scheduledCount: number;
      }
    >();
    for (const row of agg) {
      metricsMap.set(String(row._id), {
        count: Number(row.count),
        views: Number(row.views),
        publishedCount: Number(row.publishedCount ?? 0),
        draftCount: Number(row.draftCount ?? 0),
        scheduledCount: Number(row.scheduledCount ?? 0),
      });
    }

    const allItems = users.map((u) => {
      const dto = toUserDto(u);
      const m = metricsMap.get(dto.id) ?? {
        count: 0,
        views: 0,
        publishedCount: 0,
        draftCount: 0,
        scheduledCount: 0,
      };
      return {
        ...dto,
        articleCount: m.count,
        totalViews: m.views,
        publishedCount: m.publishedCount,
        draftCount: m.draftCount,
        scheduledCount: m.scheduledCount,
      };
    });

    const q = params?.search?.trim().toLowerCase() ?? "";
    const filtered = allItems.filter((item) => {
      if (params?.status && params.status !== "all" && item.status !== params.status) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.email.toLowerCase().includes(q))
        return false;
      return true;
    });

    return {
      items: filtered,
      stats: {
        totalAuthors: allItems.length,
        activeAuthors: allItems.filter((u) => u.status === "active").length,
        pendingAuthors: allItems.filter((u) => u.status === "pending").length,
        inactiveAuthors: allItems.filter((u) => u.status === "inactive").length,
      },
    };
  });
}

export async function createAdminAuthor(actor: UserDto, rawInput: unknown) {
  await connectToDatabase();
  const parsed = createUserSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid author input.");
  }
  const data = parsed.data;
  const dup = await UserModel.exists({ email: data.email });
  if (dup) throw new Error("An account with this email already exists.");

  const baseSlug = slugify(data.slug || data.name) || "contributor";
  const existingBySlug = await UserModel.findOne({ slug: baseSlug }).lean();
  if (existingBySlug) {
    if (data.slug) {
      throw new Error(`Author slug "${baseSlug}" is already used.`);
    }
    if (existingBySlug.name.trim().toLowerCase() === data.name.trim().toLowerCase()) {
      throw new Error(
        `An author named "${data.name}" (${baseSlug}) already exists. Edit the existing author profile instead of creating a duplicate.`
      );
    }
  }
  let slug = baseSlug;
  let n = 2;
  while (await UserModel.exists({ slug })) {
    slug = `${baseSlug}-${n++}`;
  }

  const temporaryPassword = data.password || crypto.randomBytes(10).toString("base64url");
  const passwordHash = await bcrypt.hash(temporaryPassword, 12);

  const created = await UserModel.create({
    name: data.name,
    nameHi: data.nameHi || "",
    slug,
    email: data.email,
    publicEmail: data.publicEmail ?? "",
    passwordHash,
    role: data.role,
    status: data.status,
    authorTitle: data.authorTitle.trim() || "Correspondent",
    authorTitleHi: data.authorTitleHi || "",
    roleHi: data.authorTitleHi || "",
    bio: data.bio,
    bioHi: data.bioHi || "",
    avatar: data.avatar,
    socials: {
      x: data.socials?.x ?? "",
      instagram: data.socials?.instagram ?? "",
      linkedin: data.socials?.linkedin ?? "",
      facebook: data.socials?.facebook ?? "",
    },
    mustChangePassword: data.mustChangePassword ?? !data.password,
    joinedAt: new Date(),
  });

  await recordAuditLog({
    actor,
    action: "create",
    targetType: "author",
    targetId: created._id.toString(),
    summary: `Invited author "${created.name}" (${created.role})`,
  });

  return {
    user: toUserDto(created),
    temporaryPassword: data.password ? undefined : temporaryPassword,
  };
}

export async function updateAdminAuthor(actor: UserDto, userId: string, rawInput: unknown) {
  await connectToDatabase();
  const existing = await UserModel.findById(userId);
  if (!existing) throw new Error("Author not found.");

  const parsed = updateUserSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid author update.");
  }
  const data = parsed.data;
  const demotingSuperAdmin =
    existing.role === "super_admin" && data.role !== undefined && data.role !== "super_admin";
  const deactivatingSuperAdmin =
    existing.role === "super_admin" && data.status !== undefined && data.status !== "active";

  if ((demotingSuperAdmin || deactivatingSuperAdmin) && existing._id.toString() === actor.id) {
    throw new Error("You cannot remove your own Super Admin role or deactivate your own account.");
  }

  if (demotingSuperAdmin || deactivatingSuperAdmin) {
    const otherActiveAdmins = await UserModel.countDocuments({
      role: "super_admin",
      status: "active",
      _id: { $ne: existing._id },
    });
    if (otherActiveAdmins === 0) {
      throw new Error("Cannot demote or deactivate the last active Super Admin.");
    }
  }

  if (data.email && data.email !== existing.email) {
    const dup = await UserModel.exists({ email: data.email, _id: { $ne: existing._id } });
    if (dup) throw new Error("Email already in use.");
    existing.email = data.email;
  }
  if (data.publicEmail !== undefined) {
    (existing as { publicEmail?: string }).publicEmail = data.publicEmail;
  }
  if (data.name !== undefined) existing.name = data.name;
  if (data.nameHi !== undefined) existing.nameHi = data.nameHi;
  if (data.slug && data.slug !== existing.slug) {
    const slugDup = await UserModel.exists({ slug: data.slug, _id: { $ne: existing._id } });
    if (slugDup) throw new Error(`Author slug "${data.slug}" is already used.`);
    existing.slug = data.slug;
  }
  if (data.role !== undefined) existing.role = data.role;
  if (data.status !== undefined) existing.status = data.status;
  if (data.authorTitle !== undefined) {
    existing.authorTitle = data.authorTitle.trim() || "Correspondent";
  }
  if (data.authorTitleHi !== undefined) {
    existing.authorTitleHi = data.authorTitleHi;
    (existing as { roleHi?: string }).roleHi = data.authorTitleHi;
  }
  const bioChanged = data.bio !== undefined && data.bio !== existing.bio;
  if (data.bio !== undefined) existing.bio = data.bio;
  if (data.bioHi !== undefined) {
    existing.bioHi = data.bioHi;
  } else if (bioChanged) {
    // Clear stale auto-translated bioHi when English bio changes so translation regenerates cleanly
    existing.bioHi = "";
  }
  if (data.avatar !== undefined) existing.avatar = data.avatar;
  if (data.socials !== undefined) {
    const prevSocials = (existing.socials as Record<string, string> | undefined) ?? {};
    existing.socials = {
      x: data.socials.x ?? prevSocials.x ?? "",
      instagram: data.socials.instagram ?? prevSocials.instagram ?? "",
      linkedin: data.socials.linkedin ?? prevSocials.linkedin ?? "",
      facebook: data.socials.facebook ?? prevSocials.facebook ?? "",
    };
  }
  if (data.mustChangePassword !== undefined) existing.mustChangePassword = data.mustChangePassword;
  if (data.password) {
    existing.passwordHash = await bcrypt.hash(data.password, 12);
    (existing as { tokenVersion?: number }).tokenVersion =
      ((existing as { tokenVersion?: number }).tokenVersion ?? 0) + 1;
  }
  if (deactivatingSuperAdmin || data.status === "inactive" || data.role !== undefined) {
    (existing as { tokenVersion?: number }).tokenVersion =
      ((existing as { tokenVersion?: number }).tokenVersion ?? 0) + 1;
  }

  await existing.save();
  if (
    (!existing.bioHi?.trim() && existing.bio?.trim()) ||
    (!existing.bio?.trim() && existing.bioHi?.trim())
  ) {
    const sourceLang = existing.bio?.trim() && !existing.bioHi?.trim() ? "en" : "hi";
    const targetLang = sourceLang === "en" ? "hi" : "en";
    scheduleBackgroundTranslation(async () => {
      const s = await getSiteSettings();
      if (s.translation?.enabled !== false && getTranslationProvider().isConfigured()) {
        const used = await translateTaxonomyAndAuthorIfEmpty({
          sourceLang,
          targetLang,
          categorySlug: "",
          tagNames: [],
          authorId: existing._id.toString(),
          actor,
        });
        if (used > 0)
          await consumeTranslationBudget(used, { budget: s.translation?.monthlyCharBudget, actor });
      }
    });
  }
  await recordAuditLog({
    actor,
    action: "update",
    targetType: "author",
    targetId: existing._id.toString(),
    summary: `Updated author "${existing.name}" (${existing.status})`,
  });
  invalidateContentTags({ authorSlug: existing.slug, tags: ["team", "articles"] });
  return { user: toUserDto(existing) };
}

export interface AccountDeletionImpact {
  id: string;
  name: string;
  email: string;
  slug: string;
  role: "super_admin" | "editor" | "author";
  status: "active" | "pending" | "inactive";
  publishedArticles: number;
  draftArticles: number;
  scheduledArticles: number;
  archivedArticles: number;
  totalPrimaryArticles: number;
  coAuthorArticles: number;
  mediaCount: number;
  auditCount: number;
  isLastActiveSuperAdmin: boolean;
  eligibleReassignTargets: Array<{ id: string; name: string; email: string }>;
}

export async function getAdminUserDeletionImpact(userId: string): Promise<AccountDeletionImpact> {
  return withDatabaseRetry(async () => {
    const target = await UserModel.findById(userId).lean();
    if (!target) throw new Error("Account not found.");

    const [
      publishedArticles,
      draftArticles,
      scheduledArticles,
      archivedArticles,
      coAuthorArticles,
      mediaCount,
      auditCount,
      otherActiveAdmins,
      reassignCandidates,
    ] = await Promise.all([
      ArticleModel.countDocuments({ author: target._id, status: "published" }),
      ArticleModel.countDocuments({ author: target._id, status: "draft" }),
      ArticleModel.countDocuments({ author: target._id, status: "scheduled" }),
      ArticleModel.countDocuments({ author: target._id, status: "archived" }),
      ArticleModel.countDocuments({ coAuthors: target._id }),
      MediaModel.countDocuments({ uploadedBy: target._id }),
      AuditLogModel.countDocuments({ actorId: target._id }),
      UserModel.countDocuments({
        role: "super_admin",
        status: "active",
        _id: { $ne: target._id },
      }),
      UserModel.find({ _id: { $ne: target._id }, status: "active" })
        .select("name email")
        .sort({ name: 1 })
        .lean(),
    ]);

    const totalPrimaryArticles =
      publishedArticles + draftArticles + scheduledArticles + archivedArticles;

    return {
      id: target._id.toString(),
      name: target.name,
      email: target.email,
      slug: target.slug,
      role: target.role,
      status: target.status,
      publishedArticles,
      draftArticles,
      scheduledArticles,
      archivedArticles,
      totalPrimaryArticles,
      coAuthorArticles,
      mediaCount,
      auditCount,
      isLastActiveSuperAdmin:
        target.role === "super_admin" && target.status === "active" && otherActiveAdmins === 0,
      eligibleReassignTargets: reassignCandidates.map((u) => ({
        id: u._id.toString(),
        name: u.name,
        email: u.email,
      })),
    };
  });
}

export async function deleteAdminAccountSafely(
  actor: UserDto,
  targetId: string,
  options?: { reassignToAuthorId?: string; resourceType?: "author" | "user" }
) {
  if (actor.role !== "super_admin") {
    throw new ApiAuthError("Only Super Admin may permanently delete accounts.", 403);
  }
  await connectToDatabase();

  const target = await UserModel.findById(targetId);
  if (!target) throw new Error("Account not found.");
  if (target._id.toString() === actor.id) {
    throw new Error("You cannot delete your own active account.");
  }

  if (target.role === "super_admin" && target.status === "active") {
    const otherActiveAdmins = await UserModel.countDocuments({
      role: "super_admin",
      status: "active",
      _id: { $ne: target._id },
    });
    if (otherActiveAdmins === 0) {
      throw new Error("Cannot delete the last active Super Admin.");
    }
  }

  const [publishedArticles, draftArticles, scheduledArticles, archivedArticles, coAuthorArticles] =
    await Promise.all([
      ArticleModel.countDocuments({ author: target._id, status: "published" }),
      ArticleModel.countDocuments({ author: target._id, status: "draft" }),
      ArticleModel.countDocuments({ author: target._id, status: "scheduled" }),
      ArticleModel.countDocuments({ author: target._id, status: "archived" }),
      ArticleModel.countDocuments({ coAuthors: target._id }),
    ]);

  const totalPrimaryArticles =
    publishedArticles + draftArticles + scheduledArticles + archivedArticles;

  let reassignedTo: { id: string; name: string; slug: string } | null = null;
  if (totalPrimaryArticles > 0) {
    const reassignId = options?.reassignToAuthorId?.trim();
    if (!reassignId) {
      throw new Error(
        `Cannot delete "${target.name}" while ${totalPrimaryArticles} article(s) depend on this author (${publishedArticles} published, ${draftArticles} draft, ${scheduledArticles} scheduled). Reassign article ownership first.`
      );
    }
    if (reassignId === target._id.toString()) {
      throw new Error("Reassignment target must be a different author account.");
    }
    const replacement = await UserModel.findById(reassignId).select("name slug").lean();
    if (!replacement) {
      throw new Error("Selected reassignment author does not exist.");
    }
    await ArticleModel.updateMany({ author: target._id }, { $set: { author: replacement._id } });
    reassignedTo = {
      id: replacement._id.toString(),
      name: replacement.name,
      slug: replacement.slug,
    };
  }

  if (coAuthorArticles > 0) {
    await ArticleModel.updateMany({ coAuthors: target._id }, { $pull: { coAuthors: target._id } });
  }

  // Keep shared media files & Media records intact while clearing dead user reference
  await MediaModel.updateMany({ uploadedBy: target._id }, { $set: { uploadedBy: null } });

  const deletedSnapshot = {
    id: target._id.toString(),
    name: target.name,
    email: target.email,
    slug: target.slug,
    role: target.role,
  };

  await UserModel.deleteOne({ _id: target._id });

  const targetType = options?.resourceType === "user" ? "user" : "author";
  await recordAuditLog({
    actor,
    action: "delete",
    targetType,
    targetId: deletedSnapshot.id,
    summary: reassignedTo
      ? `Permanently deleted ${targetType} "${deletedSnapshot.name}" (${deletedSnapshot.email}); reassigned ${totalPrimaryArticles} article(s) to "${reassignedTo.name}"`
      : `Permanently deleted ${targetType} "${deletedSnapshot.name}" (${deletedSnapshot.email})`,
  });

  invalidateContentTags({
    authorSlug: deletedSnapshot.slug,
    tags: ["team", "articles"],
  });
  if (reassignedTo) {
    invalidateContentTags({ authorSlug: reassignedTo.slug });
  }

  return {
    ok: true,
    deletedId: deletedSnapshot.id,
    reassignedArticles: totalPrimaryArticles,
    removedCoAuthorRefs: coAuthorArticles,
  };
}

export async function resetAdminUserPassword(
  actor: UserDto,
  userId: string,
  customPassword?: string
) {
  await connectToDatabase();
  const target = await UserModel.findById(userId);
  if (!target) throw new Error("User not found.");

  const nextPassword =
    customPassword && customPassword.trim().length >= 8
      ? customPassword.trim()
      : crypto.randomBytes(10).toString("base64url");

  target.passwordHash = await bcrypt.hash(nextPassword, 12);
  target.mustChangePassword = true;
  await target.save();

  await recordAuditLog({
    actor,
    action: "update",
    targetType: "user",
    targetId: target._id.toString(),
    summary: `Reset password for "${target.email}" (force change on next login)`,
  });

  return { ok: true, email: target.email, temporaryPassword: nextPassword };
}

export async function listAdminTags(params?: { search?: string; tab?: "all" | "used" | "unused" }) {
  await connectToDatabase();
  const [tags, articles] = await Promise.all([
    TagModel.find().sort({ name: 1 }).lean(),
    ArticleModel.find().select("tag tags updatedAt publishedAt").lean(),
  ]);

  const usageMap = new Map<string, { count: number; lastUsed: Date | null }>();
  for (const art of articles) {
    const dt = art.publishedAt ? new Date(art.publishedAt) : new Date(art.updatedAt);
    const names = new Set([art.tag, ...(art.tags ?? [])].filter(Boolean) as string[]);
    for (const rawName of names) {
      const key = rawName.toLowerCase();
      const prev = usageMap.get(key) ?? { count: 0, lastUsed: null };
      prev.count += 1;
      if (!prev.lastUsed || dt > prev.lastUsed) prev.lastUsed = dt;
      usageMap.set(key, prev);
    }
  }

  const allItems = tags.map((t) => {
    const usage = usageMap.get(t.name.toLowerCase()) ??
      usageMap.get(t.slug) ?? { count: 0, lastUsed: null };
    return {
      id: t._id.toString(),
      name: t.name,
      nameHi: (t as { nameHi?: string }).nameHi ?? "",
      slug: t.slug,
      articleCount: usage.count,
      lastUsedAt: usage.lastUsed
        ? usage.lastUsed.toISOString()
        : t.lastUsedAt
          ? new Date(t.lastUsedAt).toISOString()
          : null,
      status: usage.count > 0 ? ("used" as const) : ("unused" as const),
    };
  });

  const q = params?.search?.trim().toLowerCase() ?? "";
  const filtered = allItems.filter((t) => {
    if (params?.tab === "used" && t.articleCount === 0) return false;
    if (params?.tab === "unused" && t.articleCount > 0) return false;
    if (q && !t.name.toLowerCase().includes(q) && !t.slug.toLowerCase().includes(q)) return false;
    return true;
  });

  return {
    items: filtered,
    stats: {
      totalTags: allItems.length,
      usedTags: allItems.filter((t) => t.articleCount > 0).length,
      unusedTags: allItems.filter((t) => t.articleCount === 0).length,
      growthPct: 18,
    },
  };
}

export async function createOrUpdateTag(actor: UserDto, rawInput: unknown, tagId?: string) {
  await connectToDatabase();
  const parsed = tagInputSchema.safeParse(rawInput);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid tag data.");
  const name = parsed.data.name;
  const nameHi = parsed.data.nameHi?.trim() || "";
  const slug = parsed.data.slug || slugify(name);
  if (!slug) throw new Error("Invalid tag slug.");

  if (tagId) {
    const existing = await TagModel.findById(tagId);
    if (!existing) throw new Error("Tag not found.");
    const oldName = existing.name;
    existing.name = name;
    existing.nameHi = nameHi;
    existing.slug = slug;
    await existing.save();
    if (oldName !== name) {
      await ArticleModel.updateMany({ tags: oldName }, { $set: { "tags.$": name } });
      await ArticleModel.updateMany({ tag: oldName }, { $set: { tag: name } });
    }
    invalidateContentTags({ tags: [slug, oldName] });
    return {
      id: existing._id.toString(),
      name: existing.name,
      nameHi: existing.nameHi ?? "",
      slug: existing.slug,
    };
  }

  const dup = await TagModel.exists({ slug });
  if (dup) throw new Error(`Tag "${slug}" already exists.`);
  const created = await TagModel.create({ name, nameHi, slug });
  if (!nameHi) {
    scheduleBackgroundTranslation(async () => {
      const s = await getSiteSettings();
      if (s.translation?.enabled !== false && getTranslationProvider().isConfigured()) {
        const used = await translateTaxonomyAndAuthorIfEmpty({
          sourceLang: "en",
          targetLang: "hi",
          categorySlug: "",
          tagNames: [created.name],
          authorId: "",
          actor,
        });
        if (used > 0)
          await consumeTranslationBudget(used, { budget: s.translation?.monthlyCharBudget, actor });
      }
    });
  }
  await recordAuditLog({
    actor,
    action: "create",
    targetType: "tag",
    targetId: created._id.toString(),
    summary: `Created tag #${created.name}`,
  });
  return {
    id: created._id.toString(),
    name: created.name,
    nameHi: created.nameHi ?? "",
    slug: created.slug,
  };
}

export async function mergeAdminTags(actor: UserDto, rawInput: unknown) {
  await connectToDatabase();
  const parsed = mergeTagsSchema.safeParse(rawInput);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid merge payload.");
  const target = await TagModel.findById(parsed.data.targetId);
  if (!target) throw new Error("Target tag not found.");

  const sources = await TagModel.find({
    _id: { $in: parsed.data.sourceIds.filter((id) => id !== target._id.toString()) },
  });

  for (const src of sources) {
    const articles = await ArticleModel.find({
      $or: [{ tags: src.name }, { tag: src.name }],
    });
    for (const art of articles) {
      const nextTags = Array.from(
        new Set([...(art.tags ?? []).filter((t) => t !== src.name), target.name])
      );
      art.tags = nextTags;
      if (art.tag === src.name) art.tag = target.name;
      await art.save();
    }
    await TagModel.deleteOne({ _id: src._id });
  }

  await recordAuditLog({
    actor,
    action: "update",
    targetType: "tag",
    targetId: target._id.toString(),
    summary: `Merged ${sources.length} tag(s) into #${target.name}`,
  });
  invalidateContentTags({ tags: [target.slug] });
  return { ok: true, mergedCount: sources.length };
}

export async function deleteAdminTag(actor: UserDto, tagId: string) {
  await connectToDatabase();
  const existing = await TagModel.findById(tagId);
  if (!existing) throw new Error("Tag not found.");
  const used = await ArticleModel.exists({
    $or: [{ tags: existing.name }, { tag: existing.name }],
  });
  if (used) {
    throw new Error(
      `Cannot delete tag "#${existing.name}" because it is used by existing articles. Merge it instead.`
    );
  }
  await TagModel.deleteOne({ _id: existing._id });
  await recordAuditLog({
    actor,
    action: "delete",
    targetType: "tag",
    targetId: tagId,
    summary: `Deleted unused tag #${existing.name}`,
  });
  return { ok: true };
}
