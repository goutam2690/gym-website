import { after } from 'next/server';
import { ApiError, json, publicRoute, readJson } from '@/lib/api';
import { settleGatewayPayment } from '@/lib/fulfilment';
import { notifyPurchase } from '@/lib/notifications';
import { RazorpayError, razorpay, verifyPaymentSignature } from '@/lib/razorpay';
import { verifySchema } from '@/lib/validation';
import { Payment } from '@/models';

export const POST = publicRoute(
  async (req) => {
    const body = verifySchema.parse(await readJson(req));
    if (!verifyPaymentSignature(body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature))
      throw new ApiError(400, 'We could not verify this payment. If money was deducted, please contact the gym.');

    const payment = await Payment.findOne({ razorpayOrderId: body.razorpay_order_id }).select('+accessToken');
    if (!payment) throw new ApiError(404, 'Order not found.');

    // The signature proves the callback is genuine; the amount and status still come from Razorpay itself.
    let result;
    try {
      result = await settleGatewayPayment(payment, await razorpay.payment(body.razorpay_payment_id));
    } catch (error) {
      if (!(error instanceof RazorpayError)) throw error;
      result = { status: 'pending' }; // gateway unreachable: the confirmation page keeps checking
    }
    if (result.created) after(() => notifyPurchase(result.purchaseId));
    return json({ status: result.status, token: payment.accessToken });
  },
  { limit: { name: 'verify', max: 30, seconds: 600 } }
);
