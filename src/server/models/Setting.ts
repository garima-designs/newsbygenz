import { Schema, model, models, type InferSchemaType, type Model, type Types } from "mongoose";

const settingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    value: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

export type SettingDocument = InferSchemaType<typeof settingSchema> & {
  _id: Types.ObjectId;
};

export const SettingModel =
  (models.Setting as Model<SettingDocument> | undefined) ??
  model<SettingDocument>("Setting", settingSchema);
