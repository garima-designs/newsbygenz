import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ["super_admin", "editor", "author"],
      default: "author",
      required: true,
    },
    status: {
      type: String,
      enum: ["active", "pending", "inactive"],
      default: "active",
      required: true,
    },
    avatar: { type: String, default: "/mock/authors/aanya-sharma-192.webp" },
    bio: { type: String, default: "" },
    authorTitle: { type: String, default: "Contributor" },
    socials: {
      x: { type: String, trim: true, default: "" },
      instagram: { type: String, trim: true, default: "" },
      linkedin: { type: String, trim: true, default: "" },
    },
    mustChangePassword: { type: Boolean, default: false },
    joinedAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true }
);

userSchema.index({ status: 1, role: 1 });

export type UserDocument = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };

export const UserModel =
  (models.User as Model<UserDocument> | undefined) ?? model<UserDocument>("User", userSchema);
