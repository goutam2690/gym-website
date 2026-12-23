import crypto from 'node:crypto';
import { Coupon, MembershipPlan, Payment, SETTLED_STATUSES } from '../models/index.js';
import { ApiError } from './errors.js';
import { toPaise } from './money.js';
import { computePricing, couponProblem } from './pricing.js';
import { razorpay } from './razorpay.js';
import { getSettings } from './settings.js';

export const newAccessToken = () => crypto.randomBytes(24).toString('base64url');

export async function buildQuote({ planId, couponCode }) {
  const [plan, settings] = await Promise.all([
    MembershipPlan.findOne({ _id: planId, isActive: true }).lean(),
    getSettings(),
  ]);
  if (!plan) throw new ApiError(404, 'This plan is no longer available. Please choose another one.');

  let coupon = null;
  if (couponCode) {
    if (!settings.business.couponsEnabled) throw new ApiError(400, 'Coupons are not available right now.');
    coupon = await Coupon.findOne({ code: couponCode }).lean();
    const problem = couponProblem(coupon, plan);
    if (problem) throw new ApiError(400, problem, { couponCode: problem });
  }
  const pricing = computePricing({ plan, coupon, business: settings.business });
  if (pricing.total < 1) throw new ApiError(400, 'This coupon covers the full price. Please visit the gym to redeem it.');
  return { plan, settings, pricing };
}

const orderResponse = (payment, settings) => ({
  keyId: process.env.RAZORPAY_KEY_ID,
  orderId: payment.razorpayOrderId,
  amount: toPaise(payment.amount),
  currency: payment.currency,
  token: payment.accessToken,
  siteName: settings.general.siteName,
  planName: payment.planSnapshot.name,
});

export async function createCheckoutOrder(input) {
  const { plan, settings, pricing } = await buildQuote(input);
  const { name, email, phone, age, gender } = input;

  // Same attempt + same details = same order. Editing any detail starts a fresh one.
  const checkoutKey = crypto
    .createHash('sha256')
    .update(JSON.stringify([input.checkoutKey, plan._id, pricing.total, pricing.couponCode, name, email, phone, age, gender]))
    .digest('hex');

  let payment;
  try {
    payment = await Payment.create({
      checkoutKey,
      accessToken: newAccessToken(),
      customerSnapshot: { name, email, phone, age, gender },
      plan: plan._id,
      planSnapshot: { name: plan.name, durationValue: plan.durationValue, durationUnit: plan.durationUnit },
      pricing,
      amount: pricing.total,
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    const existing = await Payment.findOne({ checkoutKey }).select('+accessToken');
    if (existing && SETTLED_STATUSES.includes(existing.status)) return { alreadyPaid: true, token: existing.accessToken };
    if (!existing?.razorpayOrderId) throw new ApiError(409, 'Your order is being prepared. Please try again in a moment.');
    return orderResponse(existing, settings);
  }

  try {
    const order = await razorpay.createOrder({
      amount: toPaise(pricing.total),
      currency: 'INR',
      receipt: String(payment._id),
      notes: { plan: plan.name, paymentRecordId: String(payment._id) },
    });
    payment.razorpayOrderId = order.id;
    await payment.save();
  } catch (error) {
    await Payment.deleteOne({ _id: payment._id }); // no order exists, so nothing can be paid
    throw error;
  }
  return orderResponse(payment, settings);
}
