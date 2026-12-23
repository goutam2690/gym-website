import bcrypt from 'bcryptjs';
import { Admin } from '../src/models/index.js';
import { loginSchema, password as passwordRule } from '../src/lib/validation.js';

/** Creates the super admin from ADMIN_* variables, or resets that account's password and access. */
export async function upsertAdmin() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME = 'Gym Owner' } = process.env;
  const email = loginSchema.shape.email.safeParse(ADMIN_EMAIL || '');
  const password = passwordRule.safeParse(ADMIN_PASSWORD || '');
  if (!email.success || !password.success) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (10+ characters) in .env.local first.');
  }
  await Admin.updateOne(
    { email: email.data },
    {
      $set: { passwordHash: await bcrypt.hash(password.data, 12), role: 'superadmin', isActive: true },
      $inc: { tokenVersion: 1 },
      $setOnInsert: { name: ADMIN_NAME },
    },
    { upsert: true }
  );
  return email.data;
}
