import { MembershipPurchase } from '../models/index.js';
import { ApiError } from './errors.js';
import { invoicePdf } from './invoice.js';
import { getSettings } from './settings.js';

export async function invoiceResponse(payment) {
  if (!payment.purchase) throw new ApiError(404, 'An invoice is available once the payment is complete.');
  const [purchase, settings] = await Promise.all([MembershipPurchase.findById(payment.purchase).lean(), getSettings()]);
  return new Response(await invoicePdf({ payment, purchase, settings }), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${payment.invoiceNumber.replace(/[^\w-]/g, '')}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
