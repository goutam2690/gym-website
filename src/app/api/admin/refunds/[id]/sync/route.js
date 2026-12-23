import { logActivity } from '@/lib/activity';
import { adminRoute, json } from '@/lib/api';
import { syncRefund } from '@/lib/refunds';

export const POST = adminRoute('finance.refund', async (_req, { params, admin }) => {
  const refund = await syncRefund(params.id);
  await logActivity(admin, 'sync', 'refunds', params.id, `Refund status: ${refund.status}`);
  return json({ status: refund.status });
});
