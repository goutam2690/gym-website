import { MembershipPurchase, Payment, Refund } from '../models/index.js';
import { withTransaction } from './db.js';
import { ApiError } from './errors.js';
import { fromPaise, toPaise } from './money.js';
import { razorpay } from './razorpay.js';
import { getSettings } from './settings.js';

const TOLERANCE = 0.001; // rupee amounts are floating point

/** Reserve the amount on the payment so parallel refunds can never exceed what was paid. */
async function reserve(paymentId, amount, session) {
  const payment = await Payment.findOneAndUpdate(
    {
      _id: paymentId,
      status: { $in: ['paid', 'partially_refunded'] },
      $expr: { $lte: [{ $add: ['$refundedAmount', amount] }, { $add: ['$amount', TOLERANCE] }] },
    },
    { $inc: { refundedAmount: amount } },
    { returnDocument: 'after', session }
  );
  if (!payment) throw new ApiError(400, 'This amount is more than what is left to refund on the payment.');
  return payment;
}

/** Move a pending refund to its final state and apply the refund policy. Safe to call repeatedly. */
export async function settleRefund(refundId, status, { razorpayRefundId, failureReason } = {}) {
  const { business } = await getSettings();
  return withTransaction(async (session) => {
    const refund = await Refund.findOneAndUpdate(
      { _id: refundId, status: 'pending' },
      {
        status,
        ...(razorpayRefundId && { razorpayRefundId }),
        ...(status === 'processed' ? { processedAt: new Date() } : { failureReason }),
      },
      { returnDocument: 'after', session }
    );
    if (!refund) return Refund.findById(refundId).session(session);

    if (status === 'failed') {
      await Payment.updateOne({ _id: refund.payment }, { $inc: { refundedAmount: -refund.amount } }, { session });
      return refund;
    }

    const payment = await Payment.findById(refund.payment).session(session);
    const processed = await Refund.find({ payment: payment._id, status: 'processed' }).session(session).lean();
    const total = processed.reduce((sum, r) => sum + r.amount, 0);
    const isFull = total >= payment.amount - TOLERANCE;
    payment.status = isFull ? 'refunded' : 'partially_refunded';
    await payment.save({ session });

    const action = isFull ? business.fullRefundAction : business.partialRefundAction;
    if (action === 'cancel' && payment.purchase) {
      await MembershipPurchase.updateOne(
        { _id: payment.purchase, status: 'active' },
        {
          status: 'cancelled',
          cancelledAt: new Date(),
          cancelReason: `${isFull ? 'Full' : 'Partial'} refund: ${refund.reason || 'no reason given'}`,
          $push: { history: { action: 'cancelled', detail: 'Cancelled by refund policy', by: refund.initiatedByName || 'System' } },
        },
        { session }
      );
    }
    return refund;
  });
}

const applyGatewayRefund = (refundId, gateway) => {
  if (gateway.status === 'processed') return settleRefund(refundId, 'processed', { razorpayRefundId: gateway.id });
  if (gateway.status === 'failed')
    return settleRefund(refundId, 'failed', { razorpayRefundId: gateway.id, failureReason: 'Refund failed at Razorpay' });
  return Refund.findByIdAndUpdate(refundId, { razorpayRefundId: gateway.id }, { returnDocument: 'after' });
};

const sendToGateway = (refund, payment) =>
  razorpay.refund(
    payment.razorpayPaymentId,
    { amount: toPaise(refund.amount), speed: 'normal', notes: { refundRecordId: String(refund._id), reason: refund.reason } },
    String(refund._id)
  );

export async function createRefund({ paymentId, amount, reason, admin }) {
  const { refund, payment } = await withTransaction(async (session) => {
    const reserved = await reserve(paymentId, amount, session);
    const [created] = await Refund.create(
      [
        {
          payment: reserved._id, purchase: reserved.purchase, customer: reserved.customer,
          amount, reason, initiatedBy: admin.id, initiatedByName: admin.name,
        },
      ],
      { session }
    );
    return { refund: created, payment: reserved };
  });

  // Desk payments are handed back at the desk; there is nothing to call.
  if (payment.source === 'manual') return settleRefund(refund._id, 'processed');

  try {
    return await applyGatewayRefund(refund._id, await sendToGateway(refund, payment));
  } catch (error) {
    if (error.definite || error.status === 503) {
      await settleRefund(refund._id, 'failed', { failureReason: error.message });
      throw error;
    }
    // Unknown outcome: the money may be on its way, so stay pending and let the webhook or "Check status" settle it.
    return refund;
  }
}

/** Re-check one pending refund with Razorpay. */
export async function syncRefund(refundId) {
  const refund = await Refund.findById(refundId);
  if (!refund) throw new ApiError(404, 'Refund not found.');
  if (refund.status !== 'pending') return refund;
  const payment = await Payment.findById(refund.payment);
  const { items = [] } = await razorpay.refunds(payment.razorpayPaymentId);
  const match = items.find((r) => r.id === refund.razorpayRefundId || r.notes?.refundRecordId === String(refund._id));
  // Never reached Razorpay: send again. The idempotency key rules out a double refund.
  return applyGatewayRefund(refund._id, match || (await sendToGateway(refund, payment)));
}

/** refund.* webhooks, including refunds started from the Razorpay dashboard. */
export async function handleRefundEvent(gateway) {
  const ownId = gateway.notes?.refundRecordId;
  let refund =
    (await Refund.findOne({ razorpayRefundId: gateway.id })) ||
    (/^[a-f\d]{24}$/i.test(ownId || '') ? await Refund.findById(ownId) : null);

  if (!refund) {
    const payment = await Payment.findOne({ razorpayPaymentId: gateway.payment_id });
    if (!payment) return;
    const amount = fromPaise(gateway.amount);
    refund = await withTransaction(async (session) => {
      const reserved = await reserve(payment._id, amount, session);
      const [created] = await Refund.create(
        [
          {
            payment: reserved._id, purchase: reserved.purchase, customer: reserved.customer, amount,
            reason: 'Started in the Razorpay dashboard', initiatedByName: 'Razorpay dashboard', razorpayRefundId: gateway.id,
          },
        ],
        { session }
      );
      return created;
    });
  }
  await applyGatewayRefund(refund._id, gateway);
}
