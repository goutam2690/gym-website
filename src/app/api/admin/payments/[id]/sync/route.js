import { after } from 'next/server';
import { logActivity } from '@/lib/activity';
import { ApiError, adminRoute, json } from '@/lib/api';
import { reconcile } from '@/lib/fulfilment';
import { notifyPurchase } from '@/lib/notifications';
import { Payment } from '@/models';

/** Re-check an unfinished online payment with Razorpay. */
export const POST = adminRoute('finance.refund', async (_req, { params, admin }) => {
  const payment = await Payment.findById(params.id);
  if (!payment) throw new ApiError(404, 'Payment not found.');
  const result = await reconcile(payment);
  if (result.created) after(() => notifyPurchase(result.purchaseId));
  await logActivity(admin, 'sync', 'payments', payment._id, `Checked with Razorpay: ${result.status}`);
  return json({ status: result.status });
});
