import { adminRoute, json } from '@/lib/api';
import { clearAdminCookie } from '@/lib/auth';

export const POST = adminRoute(null, async () => {
  await clearAdminCookie();
  return json({ ok: true });
});
