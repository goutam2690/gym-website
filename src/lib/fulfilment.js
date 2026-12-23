import { Coupon, Counter, Customer, MembershipPurchase, Payment, SETTLED_STATUSES } from '../models/index.js';
import { monthKey } from './dates.js';
import { withTransaction } from './db.js';
import { ApiError } from './errors.js';
import { membershipEnd, membershipStart } from './membership.js';
import { toPaise } from './money.js';
import { razorpay } from './razorpay.js';
import { getSettings } from './settings.js';

async function nextInvoiceNumber(prefix, session) {
  const month = monthKey().replace('-', '');
  const { seq } = await Counter.findByIdAndUpdate(
    `invoice:${month}`,
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after', session }
  );
  return `${prefix}-${month}-${String(seq).padStart(4, '0')}`;
}

/** Latest end date among memberships that are still running or queued. */
async function currentMembershipEnd(customerId, session) {
  const latest = await MembershipPurchase.findOne({ customer: customerId, status: 'active', endDate: { $gte: new Date() } })
    .sort({ endDate: -1 })
    .session(session)
    .lean();
  return latest?.endDate || null;
}

/** Creates the membership for a payment and links both. Must run inside a transaction. */
export async function createMembership({ payment, customerId, settings, session, startDate, notes, by = 'System' }) {
  const { business } = settings;
  const start =
    startDate ||
    membershipStart({
      rule: business.startRule,
      stackRenewals: business.stackRenewals,
      currentEnd: await currentMembershipEnd(customerId, session),
    });
  const { name, durationValue, durationUnit } = payment.planSnapshot;
  const [purchase] = await MembershipPurchase.create(
    [
      {
        customer: customerId,
        plan: payment.plan,
        payment: payment._id,
        planSnapshot: { name, durationValue, durationUnit },
        startDate: start,
        endDate: membershipEnd(start, durationValue, durationUnit),
        amount: payment.amount,
        source: payment.source,
        notes,
        history: [{ action: 'created', detail: payment.source === 'online' ? 'Paid online' : 'Added at the desk', by }],
      },
    ],
    { session }
  );
  payment.customer = customerId;
  payment.purchase = purchase._id;
  payment.invoiceNumber = await nextInvoiceNumber(business.invoicePrefix, session);
  await payment.save({ session });
  return purchase;
}

/**
 * Turns a captured Razorpay payment into a membership, exactly once.
 * The browser callback, the webhook and status checks can all race here: the transaction plus the
 * unique index on MembershipPurchase.payment guarantee a single winner. Only the winner gets
 * `created: true`, and only the winner should send notifications.
 */
async function fulfil(paymentId, gateway) {
  const settings = await getSettings();
  return withTransaction(async (session) => {
    const payment = await Payment.findById(paymentId).session(session);
    if (payment.purchase) return { created: false, purchaseId: payment.purchase };

    // Never overwrite an existing profile from a public form.
    const { name, email, phone, age, gender } = payment.customerSnapshot;
    const customer = await Customer.findOneAndUpdate(
      { phone, email },
      { $setOnInsert: { name, age, gender, source: 'online' }, $set: { isActive: true } },
      { upsert: true, returnDocument: 'after', session, runValidators: true }
    );

    payment.status = 'paid';
    payment.failureReason = undefined;
    payment.razorpayPaymentId = gateway.id;
    payment.method = gateway.method || '';
    payment.paidAt = gateway.created_at ? new Date(gateway.created_at * 1000) : new Date();
    const purchase = await createMembership({ payment, customerId: customer._id, settings, session });

    if (payment.pricing.couponCode) {
      await Coupon.updateOne({ code: payment.pricing.couponCode }, { $inc: { usedCount: 1 } }, { session });
    }
    return { created: true, purchaseId: purchase._id };
  });
}

/** Applies a payment object fetched from (or signed by) Razorpay to our record. */
export async function settleGatewayPayment(payment, gateway) {
  const matches =
    gateway.order_id === payment.razorpayOrderId &&
    Number(gateway.amount) === toPaise(payment.amount) &&
    gateway.currency === payment.currency;
  if (!matches) {
    console.error('[payment] order or amount mismatch', payment._id, gateway.id);
    throw new ApiError(400, 'The payment does not match this order.');
  }

  let current = gateway;
  if (current.status === 'authorized') {
    try {
      current = await razorpay.capture(current.id, current.amount, current.currency);
    } catch {
      current = await razorpay.payment(current.id); // the webhook may have captured it first
    }
  }

  if (current.status === 'captured') return { status: 'paid', ...(await fulfil(payment._id, current)) };

  const status = current.status === 'failed' ? 'failed' : 'pending';
  await Payment.updateOne(
    { _id: payment._id, status: { $nin: SETTLED_STATUSES } },
    { status, failureReason: current.error_description || undefined }
  );
  return { status, created: false };
}

/** Ask Razorpay what happened to an order. Recovers payments whose browser callback never arrived. */
export async function reconcile(payment) {
  if (payment.purchase || !payment.razorpayOrderId) return { status: payment.status, created: false };
  const { items = [] } = await razorpay.orderPayments(payment.razorpayOrderId);
  const best = ['captured', 'authorized', 'created', 'failed']
    .map((status) => items.find((item) => item.status === status))
    .find(Boolean);
  return best ? settleGatewayPayment(payment, best) : { status: payment.status, created: false };
}
