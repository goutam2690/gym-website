import { json, publicRoute, readJson } from '@/lib/api';
import { createCheckoutOrder } from '@/lib/checkout';
import { checkoutSchema } from '@/lib/validation';

export const POST = publicRoute(
  async (req) => json(await createCheckoutOrder(checkoutSchema.parse(await readJson(req)))),
  { limit: { name: 'order', max: 15, seconds: 600 } }
);
