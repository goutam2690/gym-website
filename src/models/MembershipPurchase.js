import { Schema, ObjectId, defineModel, money } from './helpers.js';

const delivery = {
  status: { type: String, enum: ['none', 'sent', 'failed', 'skipped'], default: 'none' },
  detail: String,
  at: Date,
};

const schema = new Schema(
  {
    customer: { type: ObjectId, ref: 'Customer', required: true, index: true },
    plan: { type: ObjectId, ref: 'MembershipPlan', required: true, index: true },
    payment: { type: ObjectId, ref: 'Payment' },
    planSnapshot: {
      name: { type: String, required: true },
      durationValue: { type: Number, required: true },
      durationUnit: { type: String, required: true },
    },
    // Only the decision is stored. "expired" and "pending" (starts later) follow from the
    // dates, so expiry needs no scheduled job. See lib/membership.js.
    status: { type: String, enum: ['active', 'cancelled'], default: 'active' },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    amount: money,
    source: { type: String, enum: ['online', 'manual'], default: 'online' },
    cancelledAt: Date,
    cancelReason: String,
    notes: String,
    history: [{ _id: false, action: String, detail: String, by: String, at: { type: Date, default: Date.now } }],
    notifications: { email: delivery, whatsapp: delivery },
  },
  { timestamps: true }
);

// One payment can only ever produce one membership.
schema.index({ payment: 1 }, { unique: true, partialFilterExpression: { payment: { $type: 'objectId' } } });
schema.index({ status: 1, endDate: 1, startDate: 1 });
schema.index({ createdAt: -1 });

export default defineModel('MembershipPurchase', schema);
