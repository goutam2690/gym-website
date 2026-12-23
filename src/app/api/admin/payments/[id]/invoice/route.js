import { ApiError, adminRoute } from '@/lib/api';
import { invoiceResponse } from '@/lib/invoice-response';
import { Payment } from '@/models';

export const GET = adminRoute('finance.read', async (_req, { params }) => {
  const payment = await Payment.findById(params.id).lean();
  if (!payment) throw new ApiError(404, 'Payment not found.');
  return invoiceResponse(payment);
});
