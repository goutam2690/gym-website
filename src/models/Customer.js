import { Schema, defineModel } from './helpers.js';

const schema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, lowercase: true, trim: true, default: '' },
    phone: { type: String, required: true, trim: true },
    age: { type: Number, min: 12, max: 100 },
    gender: { type: String, enum: ['male', 'female', 'other', ''], default: '' },
    isActive: { type: Boolean, default: true },
    source: { type: String, enum: ['online', 'manual'], default: 'manual' },
    notes: { type: String, maxlength: 2000, default: '' },
  },
  { timestamps: true }
);

// A returning buyer is recognised by phone + email together, so families can share either one.
schema.index({ phone: 1, email: 1 }, { unique: true });
schema.index({ createdAt: -1 });

export default defineModel('Customer', schema);
