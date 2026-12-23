import { Schema, defineModel } from './helpers.js';

const schema = new Schema(
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true, trim: true },
    category: { type: String, default: 'General', trim: true },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
schema.index({ isActive: 1, sortOrder: 1 });

export default defineModel('Faq', schema);
