import { Schema, ObjectId, defineModel } from './helpers.js';

const time = { type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/ };

const schema = new Schema(
  {
    customer: { type: ObjectId, ref: 'Customer', required: true },
    // Gym-local calendar day and clock times, stored as text so no timezone can shift them.
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    checkIn: { ...time, required: true },
    checkOut: { type: String, match: /^(([01]\d|2[0-3]):[0-5]\d)?$/, default: '' },
    notes: { type: String, default: '', maxlength: 300 },
    markedBy: { type: ObjectId, ref: 'Admin' },
  },
  { timestamps: true }
);
schema.index({ customer: 1, date: -1 }, { unique: true });
schema.index({ date: -1 });

export default defineModel('Attendance', schema);
