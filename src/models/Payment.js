import { Schema, ObjectId, defineModel, money } from './helpers.js';

export const PAYMENT_STATUSES = ['created', 'pending', 'paid', 'failed', 'cancelled', 'partially_refunded', 'refunded'];
/** Statuses in which the gym has (at some point) received the money. */
export const SETTLED_STATUSES = ['paid', 'partially_refunded', 'refunded'];

const schema = new Schema(
  {
    // Sent by the browser per checkout attempt so double-clicks reuse a single order.
    checkoutKey: String,
    // Unguessable handle for the confirmation page and invoice; there is no customer login.
    accessToken: { type: String, required: true, unique: true, select: false },
    invoiceNumber: String,

    customer: { type: ObjectId, ref: 'Customer', index: true },
    customerSnapshot: { name: String, email: String, phone: String, age: Number, gender: String },
    plan: { type: ObjectId, ref: 'MembershipPlan', required: true },
    planSnapshot: { name: String, durationValue: Number, durationUnit: String },
    purchase: { type: ObjectId, ref: 'MembershipPurchase', default: null },

    pricing: {
      originalPrice: money,
      planPrice: money,
      couponCode: { type: String, default: '' },
      couponDiscount: money,
      taxLabel: String,
      taxRate: money,
      taxInclusive: Boolean,
      taxableAmount: money,
      taxAmount: money,
    },
    amount: { ...money, required: true }, // rupees
    currency: { type: String, default: 'INR' },
    refundedAmount: money, // processed refunds plus refunds in flight

    source: { type: String, enum: ['online', 'manual'], default: 'online' },
    method: { type: String, default: '' },
    status: { type: String, enum: PAYMENT_STATUSES, default: 'created' },
    failureReason: String,
    razorpayOrderId: String,
    razorpayPaymentId: String,
    paidAt: Date,
  },
  { timestamps: true }
);

const uniqueWhenSet = (field) =>
  schema.index({ [field]: 1 }, { unique: true, partialFilterExpression: { [field]: { $type: 'string' } } });
['razorpayOrderId', 'razorpayPaymentId', 'checkoutKey', 'invoiceNumber'].forEach(uniqueWhenSet);
schema.index({ status: 1, paidAt: -1 });
schema.index({ createdAt: -1 });

export default defineModel('Payment', schema);
