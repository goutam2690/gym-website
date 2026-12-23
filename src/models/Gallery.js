import { Schema, defineModel, media } from './helpers.js';

const schema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    type: { type: String, enum: ['image', 'video'], default: 'image' },
    media,
    poster: media,
    category: { type: String, required: true, trim: true },
    sortOrder: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'gallery' }
);
schema.index({ isPublished: 1, sortOrder: 1 });

export default defineModel('Gallery', schema);
