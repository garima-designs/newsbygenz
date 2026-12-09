import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const articleRevisionSchema = new Schema(
  {
    articleId: { type: Schema.Types.ObjectId, ref: "Article", required: true, index: true },
    title: { type: String, required: true, trim: true },
    excerpt: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    bodyHi: { type: String, default: "" },
    status: { type: String, default: "draft" },
    savedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    savedByName: { type: String, required: true, trim: true },
    summary: { type: String, default: "Saved edit" },
  },
  { timestamps: true }
);

articleRevisionSchema.index({ articleId: 1, createdAt: -1 });

export type ArticleRevisionDocument = InferSchemaType<typeof articleRevisionSchema> & {
  _id: Types.ObjectId;
};

export const ArticleRevisionModel =
  (models.ArticleRevision as Model<ArticleRevisionDocument> | undefined) ??
  model<ArticleRevisionDocument>("ArticleRevision", articleRevisionSchema);
