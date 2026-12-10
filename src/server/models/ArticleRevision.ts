import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const articleRevisionSchema = new Schema(
  {
    articleId: { type: Schema.Types.ObjectId, ref: "Article", required: true, index: true },
    version: { type: Number, required: true, min: 1 },
    title: { type: String, default: "" },
    excerpt: { type: String, default: "" },
    body: { type: String, default: "" },
    titleHi: { type: String, default: "" },
    excerptHi: { type: String, default: "" },
    bodyHi: { type: String, default: "" },
    translationsHiJson: { type: String, default: "" },
    status: { type: String, default: "draft" },
    savedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    savedByName: { type: String, required: true, trim: true },
    summary: { type: String, default: "Saved edit" },
  },
  { timestamps: true }
);

articleRevisionSchema.index({ articleId: 1, version: -1 }, { unique: true });
articleRevisionSchema.index({ articleId: 1, createdAt: -1 });

export type ArticleRevisionDocument = InferSchemaType<typeof articleRevisionSchema> & {
  _id: Types.ObjectId;
};

export const ArticleRevisionModel =
  (models.ArticleRevision as Model<ArticleRevisionDocument> | undefined) ??
  model<ArticleRevisionDocument>("ArticleRevision", articleRevisionSchema);
