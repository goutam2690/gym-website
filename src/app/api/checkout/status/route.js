import { after } from 'next/server';
import { ApiError, json, publicRoute } from '@/lib/api';
import { reconcile } from '@/lib/fulfilment';
import { notifyPurchase } from '@/lib/notifications';
import { RazorpayError } from '@/lib/razorpay';
import { Payment } from '@/models';

/** Polled by the confirmation page while a payment is still settling. */
export const GET = publicRoute(
  async (req) => {
    const token = new URL(req.url).searchParams.get('token') || '';
    const payment = await Payment.findOne({ accessToken: token });
    if (!payment) throw new ApiError(404, 'Order not found.');
    try {
      const result = await reconcile(payment);
      if (result.created) after(() => notifyPurchase(result.purchaseId));
      return json({ status: result.status });
    } catch (error) {
      if (error instanceof RazorpayError) return json({ status: payment.status });
      throw error;
    }
  },
  { limit: { name: 'status', max: 60, seconds: 600 } }
);
