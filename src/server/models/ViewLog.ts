import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const viewLogSchema = new Schema(
  {
    articleId: { type: Schema.Types.ObjectId, ref: "Article", required: true },
    visitorHash: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: () => new Date() },
  },
  { timestamps: false }
);

// Auto-expire visitor view dedupe entries after 30 minutes (1800 seconds)
viewLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 1800 });
viewLogSchema.index({ articleId: 1, visitorHash: 1 }, { unique: true });

export type ViewLogDocument = InferSchemaType<typeof viewLogSchema> & {
  _id: Types.ObjectId;
};

export const ViewLogModel =
  (models.ViewLog as Model<ViewLogDocument> | undefined) ??
  model<ViewLogDocument>("ViewLog", viewLogSchema);
