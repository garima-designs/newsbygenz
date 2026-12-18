import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const translationBundleFields = {
  title: { type: String, trim: true, default: "" },
  standfirst: { type: String, trim: true, default: "" },
  body: { type: String, default: "" },
  keyPoints: { type: [String], default: [] },
  pullQuote: { type: String, trim: true, default: "" },
  coverAlt: { type: String, trim: true, default: "" },
  coverCaption: { type: String, trim: true, default: "" },
  seoTitle: { type: String, trim: true, default: "" },
  seoDescription: { type: String, trim: true, default: "" },
  seoOgTitle: { type: String, trim: true, default: "" },
  seoOgDescription: { type: String, trim: true, default: "" },
  focusKeyword: { type: String, trim: true, default: "" },
  keywords: { type: [String], default: [] },
  heroHighlight: { type: String, trim: true, default: "" },
  status: { type: String, enum: ["empty", "draft", "ready"], default: "empty" },
  readTimeMinutes: { type: Number, min: 1, default: 1 },
  source: { type: String, enum: ["manual", "auto"], default: undefined },
  sourceLang: { type: String, enum: ["en", "hi"], default: undefined },
  sourceHash: { type: String, trim: true, default: "" },
  translatedAt: { type: Date, default: null },
  edited: { type: Boolean, default: false },
  reviewed: { type: Boolean, default: false },
  reviewedAt: { type: Date, default: null },
  jobStatus: {
    type: String,
    enum: ["idle", "pending", "pending-retry", "done", "failed"],
    default: "idle",
  },
  jobError: { type: String, trim: true, default: "" },
  jobAttempts: { type: Number, min: 0, default: 0 },
  lastAttemptAt: { type: Date, default: null },
};

const translationBundleSubSchema = new Schema(translationBundleFields, { _id: false });

const articleSchema = new Schema(
  {
    title: { type: String, trim: true, default: "" },
    titleHi: { type: String, trim: true },
    titleHighlight: { type: String, trim: true },
    titleHighlightHi: { type: String, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    previousSlugs: { type: [String], default: [] },
    excerpt: { type: String, trim: true, default: "" },
    excerptHi: { type: String, trim: true },
    body: { type: String, default: "" },
    bodyHi: { type: String, default: "" },
    language: { type: String, enum: ["en", "hi"], default: "en" },
    displayMode: { type: String, enum: ["toggle", "stacked"], default: "toggle" },
    translations: {
      en: { type: translationBundleSubSchema, default: () => ({}) },
      hi: { type: translationBundleSubSchema, default: () => ({}) },
    },
    autoTranslate: { type: Boolean, default: null },
    translationJob: {
      status: {
        type: String,
        enum: ["idle", "pending", "pending-retry", "done", "failed"],
        default: "idle",
      },
      sourceLang: { type: String, enum: ["en", "hi"], default: undefined },
      targetLang: { type: String, enum: ["en", "hi"], default: undefined },
      sourceHash: { type: String, trim: true, default: "" },
      attempts: { type: Number, min: 0, default: 0 },
      lastError: { type: String, trim: true, default: "" },
      queuedAt: { type: Date, default: null },
      completedAt: { type: Date, default: null },
    },
    keyPoints: { type: [String], default: [] },
    pullQuote: { type: String, trim: true, default: "" },
    pullQuoteHi: { type: String, trim: true, default: "" },
    category: { type: String, required: true, trim: true, lowercase: true },
    tag: { type: String, trim: true },
    tagHi: { type: String, trim: true },
    tags: { type: [String], default: [] },
    author: { type: Schema.Types.ObjectId, ref: "User", required: true },
    coAuthors: [{ type: Schema.Types.ObjectId, ref: "User" }],
    authorHi: { type: String, trim: true },
    heroImage: {
      src: { type: String, default: "" },
      alt: { type: String, default: "Editorial photograph" },
      caption: { type: String, default: "" },
      credit: { type: String, default: "" },
      focalPoint: {
        x: { type: Number, min: 0, max: 100, default: 64 },
        y: { type: Number, min: 0, max: 100, default: 42 },
      },
      blurDataURL: { type: String },
    },
    heroImageStyle: { type: String, enum: ["photo", "graphic"], default: "photo" },
    thumbnail: {
      src: { type: String, default: "" },
      alt: { type: String, default: "Editorial photograph" },
      blurDataURL: { type: String },
    },
    status: {
      type: String,
      enum: ["draft", "published", "scheduled", "archived"],
      default: "draft",
      required: true,
    },
    reviewRequested: { type: Boolean, default: false },
    showInHero: { type: Boolean, default: true },
    allowComments: { type: Boolean, default: true },
    relatedArticleIds: [{ type: Schema.Types.ObjectId, ref: "Article" }],
    publishedAt: { type: Date, default: null },
    scheduledAt: { type: Date, default: null },
    isFeatured: { type: Boolean, default: false },
    featuredOrder: { type: Number, min: 0, default: 0 },
    latestOrder: { type: Number, min: 1, default: null },
    readTimeMinutes: { type: Number, min: 1, default: 1 },
    revisionCounter: { type: Number, min: 0, default: 0 },
    views: { type: Number, min: 0, default: 0 },
    likes: { type: Number, min: 0, default: 0 },
    shares: { type: Number, min: 0, default: 0 },
    seo: {
      title: { type: String, trim: true, default: "" },
      description: { type: String, trim: true, default: "" },
      ogTitle: { type: String, trim: true, default: "" },
      ogDescription: { type: String, trim: true, default: "" },
      ogImage: { type: String, trim: true, default: "" },
      focusKeyword: { type: String, trim: true, default: "" },
      keywords: { type: [String], default: [] },
      canonicalUrl: { type: String, trim: true, default: "" },
    },
  },
  { timestamps: true }
);

articleSchema.index({ previousSlugs: 1 });

articleSchema.index({ status: 1, publishedAt: -1 });
articleSchema.index({ status: 1, publishedAt: -1, _id: -1 });
articleSchema.index({ status: 1, latestOrder: 1, publishedAt: -1 });
articleSchema.index({ status: 1, isFeatured: 1, featuredOrder: 1, publishedAt: -1 });
articleSchema.index({ status: 1, views: -1, publishedAt: -1 });
articleSchema.index({ category: 1, status: 1, publishedAt: -1 });
articleSchema.index({ category: 1, status: 1, views: -1, publishedAt: -1 });
articleSchema.index({ author: 1, status: 1, publishedAt: -1 });
articleSchema.index({ author: 1, status: 1, views: -1, publishedAt: -1 });
articleSchema.index({ status: 1, tag: 1, publishedAt: -1 });
articleSchema.index({ tags: 1, status: 1, publishedAt: -1 });
articleSchema.index({ tags: 1 });
articleSchema.index({ status: 1, scheduledAt: 1 });
articleSchema.index({ author: 1, status: 1 });
articleSchema.index({ "translationJob.status": 1, status: 1 });
articleSchema.index(
  {
    title: "text",
    excerpt: "text",
    "translations.hi.title": "text",
    "translations.hi.standfirst": "text",
  },
  {
    default_language: "none",
    language_override: "textIndexLanguage",
  }
);

export type ArticleDocument = InferSchemaType<typeof articleSchema> & {
  _id: Types.ObjectId;
};

export const ArticleModel =
  (models.Article as Model<ArticleDocument> | undefined) ??
  model<ArticleDocument>("Article", articleSchema);

let articleTextIndexVerified = false;

/**
 * Ensures any legacy MongoDB text index using `language_override: "language"` is replaced
 * so articles with `language: "hi"` never fail with "language override unsupported: hi".
 */
export async function ensureSafeArticleTextIndex(): Promise<void> {
  if (articleTextIndexVerified) return;
  try {
    const indexes = await ArticleModel.collection.indexes();
    for (const idx of indexes) {
      if (
        idx.weights &&
        typeof idx.name === "string" &&
        idx.language_override !== "textIndexLanguage"
      ) {
        await ArticleModel.collection.dropIndex(idx.name);
      }
    }
    await ArticleModel.createIndexes();
  } catch {
    // Non-fatal if collection does not exist yet or user lacks index admin permissions.
  }
  articleTextIndexVerified = true;
}
