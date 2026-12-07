import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const mediaSchema = new Schema(
  {
    url: { type: String, required: true, unique: true },
    avifUrl: { type: String, default: "" },
    thumbUrl: { type: String, default: "" },
    blurDataURL: { type: String, default: "" },
    filename: { type: String, required: true, trim: true },
    mime: { type: String, required: true },
    size: { type: Number, required: true },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    alt: { type: String, default: "" },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

mediaSchema.index({ createdAt: -1 });

export type MediaDocument = InferSchemaType<typeof mediaSchema> & { _id: Types.ObjectId };

export const MediaModel =
  (models.Media as Model<MediaDocument> | undefined) ?? model<MediaDocument>("Media", mediaSchema);
