import { Schema, defineModel } from './helpers.js';

const schema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['superadmin', 'manager', 'staff'], default: 'staff' },
    isActive: { type: Boolean, default: true },
    // Bumped on logout-everywhere events (password change) to invalidate issued JWTs.
    tokenVersion: { type: Number, default: 0 },
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
    lastLoginAt: Date,
  },
  { timestamps: true }
);

export default defineModel('Admin', schema);
