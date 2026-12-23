import { ApiError, publicRoute } from '@/lib/api';
import { invoiceResponse } from '@/lib/invoice-response';
import { Payment } from '@/models';

export const GET = publicRoute(
  async (_req, { params }) => {
    const payment = await Payment.findOne({ accessToken: params.token }).lean();
    if (!payment) throw new ApiError(404, 'Invoice not found.');
    return invoiceResponse(payment);
  },
  { limit: { name: 'invoice', max: 20, seconds: 600 } }
);
