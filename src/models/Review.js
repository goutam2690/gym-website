import { Schema, defineModel, media } from './helpers.js';

const schema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    image: media,
    rating: { type: Number, required: true, min: 1, max: 5 },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    isFeatured: { type: Boolean, default: false },
  },
  { timestamps: true }
);
schema.index({ status: 1, isFeatured: -1, createdAt: -1 });

export default defineModel('Review', schema);
