import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { logActivity } from '@/lib/activity';
import { ApiError, adminRoute, json, readJson } from '@/lib/api';
import { setAdminCookie } from '@/lib/auth';
import { rateLimit } from '@/lib/rate-limit';
import { password } from '@/lib/validation';
import { Admin } from '@/models';

const schema = z.object({ current: z.string().min(1, 'Enter your current password').max(200), password });

export const POST = adminRoute(null, async (req, { admin }) => {
  await rateLimit('password', admin.id, { max: 5, seconds: 900 });
  const body = schema.parse(await readJson(req));
  const account = await Admin.findById(admin.id).select('+passwordHash');
  if (!(await bcrypt.compare(body.current, account.passwordHash)))
    throw new ApiError(400, 'Your current password is incorrect.', { current: 'Incorrect password' });
  account.passwordHash = await bcrypt.hash(body.password, 12);
  account.tokenVersion += 1; // signs out every other session
  await account.save();
  await setAdminCookie(account);
  await logActivity(admin, 'password-change', 'session', admin.id, 'Changed own password');
  return json({ ok: true });
});
