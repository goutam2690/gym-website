import { formatINR, round2 } from './money.js';

export const planPrice = (plan) => plan.discountedPrice || plan.originalPrice;

/** Returns an error message, or null when the coupon can be used. */
export function couponProblem(coupon, plan, now = new Date()) {
  if (!coupon || !coupon.isActive) return 'This coupon code is not valid.';
  if (coupon.validFrom && now < new Date(coupon.validFrom)) return 'This coupon is not active yet.';
  if (coupon.validTo && now > new Date(coupon.validTo)) return 'This coupon has expired.';
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) return 'This coupon has been fully used.';
  if (coupon.plans?.length && !coupon.plans.some((id) => String(id) === String(plan._id)))
    return 'This coupon does not apply to the selected plan.';
  if (planPrice(plan) < (coupon.minAmount || 0))
    return `This coupon needs a minimum order of ${formatINR(coupon.minAmount)}.`;
  return null;
}

/** The only place a payable amount is calculated. Runs on the server for quotes and orders. */
export function computePricing({ plan, coupon = null, business }) {
  const price = planPrice(plan);
  let discount = 0;
  if (coupon) {
    discount = coupon.type === 'percent' ? (price * coupon.value) / 100 : coupon.value;
    if (coupon.type === 'percent' && coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
    discount = round2(Math.min(discount, price));
  }
  return {
    originalPrice: plan.originalPrice,
    planPrice: price,
    couponCode: coupon?.code || '',
    couponDiscount: discount,
    ...applyTax(round2(price - discount), business),
  };
}

export function applyTax(net, business, forceInclusive = false) {
  const rate = business.taxEnabled ? business.taxRate : 0;
  const inclusive = forceInclusive || business.taxInclusive;
  const taxable = inclusive ? round2(net / (1 + rate / 100)) : net;
  const tax = inclusive ? round2(net - taxable) : round2((net * rate) / 100);
  return {
    taxLabel: business.taxLabel,
    taxRate: rate,
    taxInclusive: inclusive,
    taxableAmount: taxable,
    taxAmount: tax,
    total: round2(taxable + tax),
  };
}
