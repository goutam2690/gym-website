import { NextResponse } from 'next/server';
import { ADMIN_COOKIE, readAdminToken } from './lib/token.js';

const OPEN_PAGES = ['/admin/login', '/admin/forgot', '/admin/reset'];
const OPEN_API = ['/api/admin/auth/login', '/api/admin/auth/forgot', '/api/admin/auth/reset'];

// First gate only. Pages and API routes re-check the session, role and account state in the database.
export async function proxy(request) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith('/api/');
  if ((isApi ? OPEN_API : OPEN_PAGES).includes(pathname)) return NextResponse.next();

  if (await readAdminToken(request.cookies.get(ADMIN_COOKIE)?.value)) return NextResponse.next();
  if (isApi) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 });
  return NextResponse.redirect(new URL('/admin/login', request.url));
}

export const config = { matcher: ['/admin/:path*', '/api/admin/:path*'] };
