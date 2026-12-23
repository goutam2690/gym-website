import { Schema, defineModel, money } from './helpers.js';

const schema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    slug: { type: String, required: true, unique: true },
    durationValue: { type: Number, required: true, min: 1, max: 730 },
    durationUnit: { type: String, enum: ['days', 'months', 'years'], default: 'months' },
    originalPrice: { ...money, required: true, min: 1 },
    discountedPrice: { type: Number, min: 1, default: null },
    description: { type: String, default: '', maxlength: 600 },
    benefits: [{ type: String, trim: true }],
    facilities: [{ type: String, trim: true }],
    personalTraining: { type: Boolean, default: false },
    personalTrainingNote: { type: String, default: '' },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);
schema.index({ isActive: 1, sortOrder: 1 });

export default defineModel('MembershipPlan', schema);
