import { SignJWT, jwtVerify } from 'jose';

// No database import here: proxy.js uses this file on every admin request.
export const ADMIN_COOKIE = 'gym_admin';
export const SESSION_SECONDS = 60 * 60 * 8;

const secret = () => {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new Error('JWT_SECRET must be set to at least 32 characters.');
  return new TextEncoder().encode(value);
};

export const signAdminToken = (admin) =>
  new SignJWT({ role: admin.role, v: admin.tokenVersion })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(admin._id))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(secret());

export async function readAdminToken(token) {
  if (!token) return null;
  const key = secret();
  try {
    return (await jwtVerify(token, key, { algorithms: ['HS256'] })).payload;
  } catch {
    return null;
  }
}
