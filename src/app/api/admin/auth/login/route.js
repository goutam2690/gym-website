import bcrypt from 'bcryptjs';
import { logActivity } from '@/lib/activity';
import { ApiError, json, publicRoute, readJson } from '@/lib/api';
import { setAdminCookie } from '@/lib/auth';
import { rateLimit } from '@/lib/rate-limit';
import { loginSchema } from '@/lib/validation';
import { Admin } from '@/models';

// Compared against when the email is unknown, so timing does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

export const POST = publicRoute(
  async (req) => {
    const { email, password } = loginSchema.parse(await readJson(req));
    await rateLimit('login-email', email, { max: 10, seconds: 900 });

    const admin = await Admin.findOne({ email }).select('+passwordHash');
    const valid = await bcrypt.compare(password, admin?.passwordHash || DUMMY_HASH);
    if (!admin || !valid || !admin.isActive) throw new ApiError(401, 'Incorrect email or password.');

    admin.lastLoginAt = new Date();
    await admin.save();
    await setAdminCookie(admin);
    await logActivity({ id: admin._id, name: admin.name }, 'login', 'session', admin._id, 'Signed in');
    return json({ ok: true });
  },
  { limit: { name: 'login', max: 20, seconds: 900 } }
);
