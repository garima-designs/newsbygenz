import type { UserDto } from "@/server/auth/session";
import { connectToDatabase, isDatabaseConfigured } from "@/server/db/connect";
import { ArticleModel, SettingModel } from "@/server/models";
import { recordAuditLog } from "@/server/services/audit.service";
import { invalidateContentTags } from "@/server/services/revalidate";
import { homepageSettingsSchema } from "@/server/validation/cms.schemas";

export interface HomepageSectionOrderItem {
  id: string;
  visible: boolean;
  order: number;
}

export interface HomepageConfig {
  heroMode: "auto" | "manual";
  heroSlideCount: number;
  heroAutoplay: boolean;
  heroIntervalMs: number;
  pinnedArticleIds: string[];
  trendingMode: "auto" | "manual";
  manualTrendingIds: string[];
  breakingTicker: {
    enabled: boolean;
    text: string;
    textHi: string;
    href: string;
    expiresAt: string;
  };
  sections: HomepageSectionOrderItem[];
}

export const DEFAULT_HOMEPAGE_CONFIG: HomepageConfig = {
  heroMode: "auto",
  heroSlideCount: 4,
  heroAutoplay: true,
  heroIntervalMs: 6000,
  pinnedArticleIds: [],
  trendingMode: "auto",
  manualTrendingIds: [],
  breakingTicker: {
    enabled: false,
    text: "",
    textHi: "",
    href: "",
    expiresAt: "",
  },
  sections: [],
};

export async function getHomepageConfig(): Promise<HomepageConfig> {
  if (!isDatabaseConfigured()) {
    return DEFAULT_HOMEPAGE_CONFIG;
  }
  try {
    await connectToDatabase();
    const doc = await SettingModel.findOne({ key: "homepage" }).lean();
    if (!doc?.value) return DEFAULT_HOMEPAGE_CONFIG;

    const parsed = homepageSettingsSchema.safeParse(doc.value);
    if (!parsed.success) return DEFAULT_HOMEPAGE_CONFIG;

    return {
      ...parsed.data,
      breakingTicker: {
        ...parsed.data.breakingTicker,
        expiresAt: parsed.data.breakingTicker.expiresAt || "",
      },
    };
  } catch {
    return DEFAULT_HOMEPAGE_CONFIG;
  }
}

export async function updateHomepageConfig(
  actor: UserDto,
  rawInput: unknown
): Promise<HomepageConfig> {
  await connectToDatabase();
  const parsed = homepageSettingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid homepage configuration.");
  }

  const normalized: HomepageConfig = {
    ...parsed.data,
    breakingTicker: {
      ...parsed.data.breakingTicker,
      expiresAt: parsed.data.breakingTicker.expiresAt || "",
    },
  };

  await SettingModel.updateOne(
    { key: "homepage" },
    { $set: { key: "homepage", value: normalized } },
    { upsert: true }
  );

  await recordAuditLog({
    actor,
    action: "settings",
    targetType: "setting",
    targetId: "homepage",
    summary: `Updated homepage layout (${normalized.heroMode}, ${normalized.heroSlideCount} hero slides)`,
  });

  invalidateContentTags({});
  return normalized;
}

export async function listPublishedArticleOptions() {
  if (!isDatabaseConfigured()) return [];
  await connectToDatabase();
  const docs = await ArticleModel.find({ status: "published" })
    .sort({ publishedAt: -1 })
    .limit(100)
    .select("_id title slug category publishedAt views isFeatured featuredOrder")
    .lean();

  return docs.map((d) => ({
    id: d._id.toString(),
    title: d.title,
    slug: d.slug,
    category: d.category,
    publishedAt: d.publishedAt ? new Date(d.publishedAt).toISOString() : "",
    views: Number(d.views ?? 0),
    isFeatured: Boolean(d.isFeatured),
    featuredOrder: Number(d.featuredOrder ?? 0),
  }));
}
