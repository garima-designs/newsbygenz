import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const videoSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    title: { type: String, required: true, trim: true },
    titleHi: { type: String, trim: true },
    tag: { type: String, required: true, trim: true },
    tagHi: { type: String, trim: true },
    thumbnail: { type: String, required: true },
    blurDataURL: { type: String },
    youtubeUrl: { type: String, required: true },
    durationLabel: { type: String },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
    showOnHomepage: { type: Boolean, default: true },
    isSample: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

export type VideoDocument = InferSchemaType<typeof videoSchema> & { _id: Types.ObjectId };

export const VideoModel =
  (models.Video as Model<VideoDocument> | undefined) ?? model<VideoDocument>("Video", videoSchema);
