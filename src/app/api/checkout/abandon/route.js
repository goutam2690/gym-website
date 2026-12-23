import { z } from 'zod';
import { json, publicRoute, readJson } from '@/lib/api';
import { Payment } from '@/models';

const schema = z.object({
  token: z.string().min(20).max(64),
  outcome: z.enum(['cancelled', 'failed']),
  reason: z.string().trim().max(200).default(''),
});

/** Records a closed or failed checkout. It can only touch unpaid orders, and a later real payment still wins. */
export const POST = publicRoute(
  async (req) => {
    const { token, outcome, reason } = schema.parse(await readJson(req));
    await Payment.updateOne(
      { accessToken: token, status: { $in: ['created', 'cancelled', 'failed'] } },
      { status: outcome, failureReason: reason }
    );
    return json({ ok: true });
  },
  { limit: { name: 'abandon', max: 30, seconds: 600 } }
);
