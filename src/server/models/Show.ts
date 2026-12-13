import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const showSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    title: { type: String, required: true, trim: true },
    titleHi: { type: String, trim: true },
    coverImage: { type: String, default: "" },
    blurDataURL: { type: String },
    gradient: {
      type: String,
      enum: [
        "show-gradient-purple",
        "show-gradient-crimson",
        "show-gradient-amber",
        "show-gradient-sunset",
        "show-gradient-violet",
      ],
      default: "show-gradient-purple",
    },
    order: { type: Number, required: true, min: 1 },
    link: { type: String, trim: true, default: "" },
    published: { type: Boolean, default: true },
    showOnHomepage: { type: Boolean, default: true },
    isSample: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

export type ShowDocument = InferSchemaType<typeof showSchema> & { _id: Types.ObjectId };

export const ShowModel =
  (models.Show as Model<ShowDocument> | undefined) ?? model<ShowDocument>("Show", showSchema);
