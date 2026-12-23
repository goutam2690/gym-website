import { redirect } from 'next/navigation';
import { getCurrentAdmin } from './auth.js';
import { can } from './permissions.js';

/** Page-level guard. The matching API routes enforce the same permission independently. */
export async function requirePage(permission) {
  const admin = await getCurrentAdmin();
  if (!admin) redirect('/admin/login');
  if (permission && !can(admin, permission)) redirect('/admin');
  return admin;
}
