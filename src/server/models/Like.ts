import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const likeSchema = new Schema(
  {
    articleId: { type: Schema.Types.ObjectId, ref: "Article", required: true },
    visitorHash: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: () => new Date() },
  },
  { timestamps: false }
);

likeSchema.index({ articleId: 1, visitorHash: 1 }, { unique: true });

export type LikeDocument = InferSchemaType<typeof likeSchema> & { _id: Types.ObjectId };

export const LikeModel =
  (models.Like as Model<LikeDocument> | undefined) ?? model<LikeDocument>("Like", likeSchema);
