import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const showSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    title: { type: String, required: true, trim: true },
    titleHi: { type: String, trim: true },
    coverImage: { type: String, required: true },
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
  },
  { timestamps: true }
);

export type ShowDocument = InferSchemaType<typeof showSchema> & { _id: Types.ObjectId };

export const ShowModel =
  (models.Show as Model<ShowDocument> | undefined) ?? model<ShowDocument>("Show", showSchema);
