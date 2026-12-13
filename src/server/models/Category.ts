import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const categorySchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    label: { type: String, required: true, trim: true },
    labelHi: { type: String, trim: true, default: "" },
    nameHi: { type: String, trim: true, default: "" },
    description: { type: String, required: true, trim: true },
    descriptionHi: { type: String, trim: true, default: "" },
    coverImage: {
      type: String,
      default: "/brand/logo-app-icon.png",
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      required: true,
    },
    color: { type: String, trim: true, default: "brand-blue" },
    showInNav: { type: Boolean, default: true },
    showOnHomepage: { type: Boolean, default: true },
    legacySlugs: { type: [String], default: [] },
    order: { type: Number, default: 0 },
    subTags: { type: [String], default: [] },
  },
  { timestamps: true }
);

categorySchema.index({ order: 1, status: 1 });
categorySchema.index({ legacySlugs: 1 });

export type CategoryDocument = InferSchemaType<typeof categorySchema> & {
  _id: Types.ObjectId;
};

export const CategoryModel =
  (models.Category as Model<CategoryDocument> | undefined) ??
  model<CategoryDocument>("Category", categorySchema);
