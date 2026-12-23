import { ApiError, adminRoute, json } from '@/lib/api';
import { Payment, Refund } from '@/models';

export const GET = adminRoute('finance.read', async (_req, { params }) => {
  const payment = await Payment.findById(params.id).lean();
  if (!payment) throw new ApiError(404, 'Payment not found.');
  return json({ ...payment, refunds: await Refund.find({ payment: payment._id }).sort({ createdAt: -1 }).lean() });
});
