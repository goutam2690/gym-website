import { cookies } from 'next/headers';
import { Admin } from '../models/index.js';
import { connectDB } from './db.js';
import { ADMIN_COOKIE, SESSION_SECONDS, readAdminToken, signAdminToken } from './token.js';

/** The signed-in admin, re-read from the database so deactivation and role changes apply at once. */
export async function getCurrentAdmin() {
  const claims = await readAdminToken((await cookies()).get(ADMIN_COOKIE)?.value);
  if (!claims) return null;
  await connectDB();
  const admin = await Admin.findById(claims.sub).lean();
  if (!admin || !admin.isActive || admin.tokenVersion !== claims.v) return null;
  return { id: String(admin._id), name: admin.name, email: admin.email, role: admin.role };
}

export async function setAdminCookie(admin) {
  (await cookies()).set(ADMIN_COOKIE, await signAdminToken(admin), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_SECONDS,
  });
}

export const clearAdminCookie = async () => (await cookies()).delete(ADMIN_COOKIE);
