import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const tagSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    nameHi: { type: String, trim: true, default: "" },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    lastUsedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

tagSchema.index({ name: 1 });

export type TagDocument = InferSchemaType<typeof tagSchema> & { _id: Types.ObjectId };

export const TagModel =
  (models.Tag as Model<TagDocument> | undefined) ?? model<TagDocument>("Tag", tagSchema);
