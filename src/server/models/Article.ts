import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const articleSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    titleHi: { type: String, trim: true },
    titleHighlight: { type: String, trim: true },
    titleHighlightHi: { type: String, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    excerpt: { type: String, required: true, trim: true },
    excerptHi: { type: String, trim: true },
    body: { type: String, required: true },
    bodyHi: { type: String, default: "" },
    language: { type: String, enum: ["en", "hi"], default: "en" },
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
      src: { type: String, required: true },
      alt: { type: String, required: true },
      caption: { type: String, default: "" },
      credit: { type: String, default: "" },
      focalPoint: {
        x: { type: Number, min: 0, max: 100, default: 50 },
        y: { type: Number, min: 0, max: 100, default: 45 },
      },
      blurDataURL: { type: String },
    },
    thumbnail: {
      src: { type: String, required: true },
      alt: { type: String, required: true },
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
    views: { type: Number, min: 0, default: 0 },
    likes: { type: Number, min: 0, default: 0 },
    shares: { type: Number, min: 0, default: 0 },
    seo: {
      title: { type: String, trim: true, default: "" },
      description: { type: String, trim: true, default: "" },
      ogImage: { type: String, trim: true, default: "" },
      canonicalUrl: { type: String, trim: true, default: "" },
    },
  },
  { timestamps: true }
);

articleSchema.index({ status: 1, publishedAt: -1 });
articleSchema.index({ category: 1, status: 1, publishedAt: -1 });
articleSchema.index({ tags: 1 });
articleSchema.index({ status: 1, scheduledAt: 1 });
articleSchema.index({ author: 1, status: 1 });
articleSchema.index({ title: "text", excerpt: "text" });

export type ArticleDocument = InferSchemaType<typeof articleSchema> & {
  _id: Types.ObjectId;
};

export const ArticleModel =
  (models.Article as Model<ArticleDocument> | undefined) ??
  model<ArticleDocument>("Article", articleSchema);
