import { logActivity } from '@/lib/activity';
import { adminRoute, json, readJson } from '@/lib/api';
import { formatINR } from '@/lib/money';
import { createRefund } from '@/lib/refunds';
import { refundSchema } from '@/lib/validation';

export const POST = adminRoute('finance.refund', async (req, { params, admin }) => {
  const { amount, reason } = refundSchema.parse(await readJson(req));
  await logActivity(admin, 'refund', 'payments', params.id, `Refund of ${formatINR(amount)} requested: ${reason}`);
  const refund = await createRefund({ paymentId: params.id, amount, reason, admin });
  return json({ id: String(refund._id), status: refund.status }, 201);
});
