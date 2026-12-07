import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const auditLogSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    actorEmail: { type: String, required: true, trim: true },
    action: {
      type: String,
      enum: ["create", "update", "delete", "publish", "archive", "schedule", "settings", "media"],
      required: true,
    },
    targetType: {
      type: String,
      enum: [
        "article",
        "category",
        "author",
        "tag",
        "enquiry",
        "media",
        "setting",
        "show",
        "video",
        "user",
      ],
      required: true,
    },
    targetId: { type: String, required: true },
    summary: { type: String, required: true },
    meta: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ targetType: 1, targetId: 1 });

export type AuditLogDocument = InferSchemaType<typeof auditLogSchema> & {
  _id: Types.ObjectId;
};

export const AuditLogModel =
  (models.AuditLog as Model<AuditLogDocument> | undefined) ??
  model<AuditLogDocument>("AuditLog", auditLogSchema);
