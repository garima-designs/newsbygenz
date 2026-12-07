import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const enquirySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["contribution", "press", "correction", "careers", "partnership", "general"],
      default: "general",
      required: true,
    },
    status: {
      type: String,
      enum: ["new", "in_progress", "resolved"],
      default: "new",
      required: true,
    },
    receivedAt: { type: Date, default: () => new Date() },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

enquirySchema.index({ status: 1, receivedAt: -1 });
enquirySchema.index({ category: 1, receivedAt: -1 });

export type EnquiryDocument = InferSchemaType<typeof enquirySchema> & {
  _id: Types.ObjectId;
};

export const EnquiryModel =
  (models.Enquiry as Model<EnquiryDocument> | undefined) ??
  model<EnquiryDocument>("Enquiry", enquirySchema);
