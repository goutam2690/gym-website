import { Schema, defineModel } from './helpers.js';

const schema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    status: { type: String, enum: ['pending', 'contacted', 'resolved'], default: 'pending' },
    notes: [{ _id: false, text: String, by: String, at: { type: Date, default: Date.now } }],
  },
  { timestamps: true }
);
schema.index({ status: 1, createdAt: -1 });

export default defineModel('Enquiry', schema);
