import mongoose, { Schema, type InferSchemaType } from "mongoose";

const previewDraftSchema = new Schema(
  {
    token: { type: String, required: true, unique: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    payloadJson: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true }
);

export type PreviewDraftDocument = InferSchemaType<typeof previewDraftSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PreviewDraftModel =
  (mongoose.models.PreviewDraft as mongoose.Model<PreviewDraftDocument>) ||
  mongoose.model<PreviewDraftDocument>("PreviewDraft", previewDraftSchema);
