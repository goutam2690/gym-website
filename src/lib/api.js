import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { getCurrentAdmin } from './auth.js';
import { connectDB } from './db.js';
import { ApiError } from './errors.js';
import { can } from './permissions.js';
import { clientIp, rateLimit } from './rate-limit.js';

export { ApiError };
export const json = (data, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

function toResponse(error) {
  if (error instanceof ApiError) return json({ error: error.message, fields: error.fields }, error.status);
  if (error instanceof ZodError) {
    const fields = {};
    for (const issue of error.issues) fields[issue.path.join('.')] ??= issue.message;
    return json({ error: error.issues[0]?.message || 'Please check the form.', fields }, 400);
  }
  if (error?.code === 11000) {
    const names = Object.keys(error.keyPattern || {}).join(' and ');
    return json({ error: `A record with the same ${names || 'details'} already exists.` }, 409);
  }
  if (error?.name === 'ValidationError') {
    const fields = Object.fromEntries(Object.entries(error.errors).map(([k, v]) => [k, v.message]));
    return json({ error: Object.values(fields)[0], fields }, 400);
  }
  if (error?.name === 'CastError') return json({ error: 'That record could not be found.' }, 404);
  console.error('[api]', error);
  return json({ error: 'Something went wrong on our side. Please try again.' }, 500);
}

/** Reject cross-site writes. SameSite cookies already block most; this covers the rest. */
function assertSameOrigin(req) {
  if (['GET', 'HEAD'].includes(req.method)) return;
  const origin = req.headers.get('origin');
  if (!origin) return;
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  let originHost = null;
  try {
    originHost = new URL(origin).host;
  } catch {}
  if (originHost !== host) throw new ApiError(403, 'Cross-site request blocked.');
}

export async function readJson(req) {
  if (Number(req.headers.get('content-length') || 0) > 200_000) throw new ApiError(413, 'Request is too large.');
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'Invalid request body.');
  return body;
}

/** Public endpoint. `limit`: { name, max, seconds } per IP address. */
export const publicRoute = (handler, { limit } = {}) => async (req, ctx) => {
  try {
    assertSameOrigin(req);
    await connectDB();
    if (limit) await rateLimit(limit.name, clientIp(req), limit);
    return await handler(req, { params: (await ctx?.params) || {} });
  } catch (error) {
    return toResponse(error);
  }
};

export function assertCan(admin, permission) {
  if (!can(admin, permission)) throw new ApiError(403, 'Your role does not allow this action.');
}

/** Admin endpoint. Pass a permission, or null when any signed-in admin may call it. */
export const adminRoute = (permission, handler) => async (req, ctx) => {
  try {
    assertSameOrigin(req);
    const admin = await getCurrentAdmin();
    if (!admin) throw new ApiError(401, 'Please sign in again.');
    if (permission) assertCan(admin, permission);
    return await handler(req, { params: (await ctx?.params) || {}, admin });
  } catch (error) {
    return toResponse(error);
  }
};
