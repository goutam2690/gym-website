import { Schema, ObjectId, defineModel, money } from './helpers.js';

const schema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: { type: String, enum: ['percent', 'flat'], default: 'percent' },
    value: { type: Number, required: true, min: 1 },
    maxDiscount: { type: Number, min: 0, default: null },
    minAmount: money,
    plans: [{ type: ObjectId, ref: 'MembershipPlan' }], // empty = every plan
    usageLimit: { type: Number, min: 1, default: null },
    usedCount: { type: Number, default: 0 },
    validFrom: { type: Date, default: null },
    validTo: { type: Date, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default defineModel('Coupon', schema);
