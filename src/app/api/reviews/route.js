import { json, publicRoute, readJson } from '@/lib/api';
import { publicReviewSchema } from '@/lib/validation';
import { Review } from '@/models';

// The schema has no status field, so a visitor cannot approve their own review.
export const POST = publicRoute(
  async (req) => {
    await Review.create(publicReviewSchema.parse(await readJson(req)));
    return json({ ok: true }, 201);
  },
  { limit: { name: 'review', max: 3, seconds: 3600 } }
);
