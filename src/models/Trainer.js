import { Schema, defineModel, media } from './helpers.js';

const schema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    designation: { type: String, required: true, trim: true },
    image: media,
    experienceYears: { type: Number, min: 0, max: 60, default: 0 },
    specializations: [{ type: String, trim: true }],
    certifications: [{ type: String, trim: true }],
    bio: { type: String, default: '', maxlength: 1000 },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);
schema.index({ isActive: 1, sortOrder: 1 });

export default defineModel('Trainer', schema);
