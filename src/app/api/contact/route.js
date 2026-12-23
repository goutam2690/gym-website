import { after } from 'next/server';
import { json, publicRoute, readJson } from '@/lib/api';
import { emailLayout, sendEmail } from '@/lib/email';
import { getSettings } from '@/lib/settings';
import { siteUrl } from '@/lib/site-url';
import { contactSchema } from '@/lib/validation';
import { Enquiry } from '@/models';

export const POST = publicRoute(
  async (req) => {
    const enquiry = await Enquiry.create(contactSchema.parse(await readJson(req)));
    after(async () => {
      const { general, contact } = await getSettings();
      if (!contact.email) return;
      await sendEmail({
        to: contact.email,
        replyTo: enquiry.email,
        subject: `New enquiry from ${enquiry.name}`,
        html: emailLayout({
          siteName: general.siteName,
          heading: 'New website enquiry',
          intro: enquiry.message,
          rows: [['Name', enquiry.name], ['Email', enquiry.email], ['Phone', enquiry.phone]],
          button: { label: 'Open enquiries', url: `${siteUrl()}/admin/enquiries` },
        }),
      });
    });
    return json({ ok: true }, 201);
  },
  { limit: { name: 'contact', max: 5, seconds: 600 } }
);
