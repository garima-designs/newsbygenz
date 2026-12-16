import mongoose, { Schema, type InferSchemaType } from "mongoose";

const mediaSchema = new Schema(
  {
    url: { type: String, required: true, unique: true },
    secure_url: { type: String, default: "" },
    public_id: { type: String, default: "", index: true },
    avifUrl: { type: String, default: "" },
    thumbUrl: { type: String, default: "" },
    blurDataURL: { type: String, default: "" },
    filename: { type: String, required: true, trim: true },
    mime: { type: String, required: true },
    format: { type: String, default: "webp" },
    size: { type: Number, required: true },
    bytes: { type: Number, default: 0 },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    hash: { type: String, default: "", index: true },
    kind: {
      type: String,
      enum: ["cover", "body", "avatar", "general"],
      default: "general",
    },
    alt: { type: String, default: "" },
    caption: { type: String, default: "" },
    credit: { type: String, default: "" },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: false, default: null },
  },
  { timestamps: true }
);

export type MediaDocument = InferSchemaType<typeof mediaSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const MediaModel =
  (mongoose.models.Media as mongoose.Model<MediaDocument>) ||
  mongoose.model<MediaDocument>("Media", mediaSchema);
