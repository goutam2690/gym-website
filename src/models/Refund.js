import { Schema, ObjectId, defineModel, money } from './helpers.js';

const schema = new Schema(
  {
    payment: { type: ObjectId, ref: 'Payment', required: true, index: true },
    purchase: { type: ObjectId, ref: 'MembershipPurchase' },
    customer: { type: ObjectId, ref: 'Customer' },
    amount: { ...money, required: true },
    reason: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'processed', 'failed'], default: 'pending' },
    razorpayRefundId: String,
    failureReason: String,
    initiatedBy: { type: ObjectId, ref: 'Admin' },
    initiatedByName: String,
    processedAt: Date,
  },
  { timestamps: true }
);
schema.index(
  { razorpayRefundId: 1 },
  { unique: true, partialFilterExpression: { razorpayRefundId: { $type: 'string' } } }
);
schema.index({ status: 1, processedAt: -1 });

export default defineModel('Refund', schema);
