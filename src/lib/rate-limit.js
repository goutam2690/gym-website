import { RateLimit } from '../models/index.js';
import { connectDB } from './db.js';
import { ApiError } from './errors.js';

export const clientIp = (req) =>
  req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';

/** Allow `max` hits per `seconds` for a name + subject; throws 429 beyond that. */
export async function rateLimit(name, subject, { max, seconds }) {
  await connectDB();
  const window = Math.floor(Date.now() / (seconds * 1000));
  const _id = `${name}:${subject}:${window}`;
  const hit = () =>
    RateLimit.findOneAndUpdate(
      { _id },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 1) * seconds * 1000) } },
      { upsert: true, returnDocument: 'after' }
    ).lean();
  // Two simultaneous first hits can collide on the upsert; the second attempt then finds the row.
  const { count } = await hit().catch((e) => (e.code === 11000 ? hit() : Promise.reject(e)));
  if (count > max) throw new ApiError(429, 'Too many attempts. Please wait a little and try again.');
}
