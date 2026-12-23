import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { logActivity } from '@/lib/activity';
import { ApiError, json, publicRoute, readJson } from '@/lib/api';
import { password } from '@/lib/validation';
import { Admin } from '@/models';

const schema = z.object({ token: z.string().min(20).max(100), password });

export const POST = publicRoute(
  async (req) => {
    const body = schema.parse(await readJson(req));
    const passwordHash = await bcrypt.hash(body.password, 12);
    const admin = await Admin.findOneAndUpdate(
      {
        resetTokenHash: crypto.createHash('sha256').update(body.token).digest('hex'),
        resetTokenExpires: { $gt: new Date() },
        isActive: true,
      },
      { $set: { passwordHash }, $inc: { tokenVersion: 1 }, $unset: { resetTokenHash: 1, resetTokenExpires: 1 } }
    );
    if (!admin) throw new ApiError(400, 'This reset link is invalid or has expired. Request a new one.');
    await logActivity({ id: admin._id, name: admin.name }, 'password-reset', 'session', admin._id, 'Reset password by email');
    return json({ ok: true });
  },
  { limit: { name: 'reset', max: 10, seconds: 900 } }
);
