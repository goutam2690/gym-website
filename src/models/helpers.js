import mongoose from 'mongoose';

export const { Schema } = mongoose;
export const ObjectId = Schema.Types.ObjectId;

/** Reuse the compiled model across hot reloads and serverless invocations. */
export const defineModel = (name, schema) => mongoose.models[name] || mongoose.model(name, schema);

export const money = { type: Number, min: 0, default: 0 };
export const media = {
  url: { type: String, trim: true, default: '' },
  publicId: { type: String, trim: true, default: '' },
};
