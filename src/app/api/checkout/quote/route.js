import { json, publicRoute, readJson } from '@/lib/api';
import { buildQuote } from '@/lib/checkout';
import { quoteSchema } from '@/lib/validation';

export const POST = publicRoute(
  async (req) => json({ pricing: (await buildQuote(quoteSchema.parse(await readJson(req)))).pricing }),
  { limit: { name: 'quote', max: 40, seconds: 600 } }
);
