import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const categorySchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    label: { type: String, required: true, trim: true },
    labelHi: { type: String, trim: true, default: "" },
    description: { type: String, required: true, trim: true },
    coverImage: {
      type: String,
      default: "/mock/cards/g20-climate-compact-india-proposal-card.webp",
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      required: true,
    },
    color: { type: String, trim: true, default: "brand-blue" },
    showInNav: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    subTags: { type: [String], default: [] },
  },
  { timestamps: true }
);

categorySchema.index({ order: 1, status: 1 });

export type CategoryDocument = InferSchemaType<typeof categorySchema> & {
  _id: Types.ObjectId;
};

export const CategoryModel =
  (models.Category as Model<CategoryDocument> | undefined) ??
  model<CategoryDocument>("Category", categorySchema);
