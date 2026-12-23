import crypto from 'node:crypto';
import { after } from 'next/server';
import { z } from 'zod';
import { json, publicRoute, readJson } from '@/lib/api';
import { emailConfigured, emailLayout, sendEmail } from '@/lib/email';
import { getSettings } from '@/lib/settings';
import { siteUrl } from '@/lib/site-url';
import { loginSchema } from '@/lib/validation';
import { Admin } from '@/models';

const schema = z.object({ email: loginSchema.shape.email });

export const POST = publicRoute(
  async (req) => {
    const { email } = schema.parse(await readJson(req));
    // Runs after the response, so neither the reply nor its timing says whether the account exists.
    after(async () => {
      const admin = await Admin.findOne({ email, isActive: true });
      if (!admin) return;
      const token = crypto.randomBytes(32).toString('base64url');
      admin.resetTokenHash = crypto.createHash('sha256').update(token).digest('hex');
      admin.resetTokenExpires = new Date(Date.now() + 30 * 60 * 1000);
      await admin.save();
      const url = `${siteUrl()}/admin/reset?token=${token}`;
      if (!emailConfigured() && process.env.NODE_ENV !== 'production') console.log(`[dev] Password reset link: ${url}`);
      const { general } = await getSettings();
      await sendEmail({
        to: admin.email,
        subject: 'Reset your admin password',
        html: emailLayout({
          siteName: general.siteName,
          heading: 'Reset your password',
          intro: 'Use the button below within 30 minutes. If you did not ask for this, you can ignore the email.',
          button: { label: 'Choose a new password', url },
        }),
      });
    });
    return json({ ok: true });
  },
  { limit: { name: 'forgot', max: 5, seconds: 900 } }
);
