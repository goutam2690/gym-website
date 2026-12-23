import { MembershipPurchase, Payment } from '../models/index.js';
import { connectDB } from './db.js';
import { formatDate } from './dates.js';
import { emailConfigured, emailLayout, sendEmail } from './email.js';
import { invoicePdf } from './invoice.js';
import { formatINR } from './money.js';
import { getSettings } from './settings.js';
import { siteUrl } from './site-url.js';
import { sendWhatsAppTemplate } from './whatsapp.js';

/** Email (with invoice) + WhatsApp for one membership. Outcomes are stored and shown in the admin panel. */
export async function notifyPurchase(purchaseId) {
  await connectDB();
  const [purchase, settings] = await Promise.all([MembershipPurchase.findById(purchaseId).lean(), getSettings()]);
  const payment = await Payment.findById(purchase?.payment).select('+accessToken').lean();
  if (!payment) return null;

  const { name, email, phone } = payment.customerSnapshot;
  const { general, contact } = settings;
  const transactionId = payment.razorpayPaymentId || payment.invoiceNumber;

  const sendMail = async () => {
    if (!email) return { status: 'skipped', detail: 'No email address on record' };
    if (!emailConfigured()) return { status: 'skipped', detail: 'SMTP is not configured' };
    return sendEmail({
      to: email,
      subject: `Your ${purchase.planSnapshot.name} membership is confirmed`,
      html: emailLayout({
        siteName: general.siteName,
        heading: `Welcome in, ${name.split(' ')[0]}.`,
        intro: 'Your payment went through and your membership is set up. Your invoice is attached.',
        rows: [
          ['Plan', purchase.planSnapshot.name],
          ['Amount paid', formatINR(payment.amount)],
          ['Transaction ID', transactionId],
          ['Starts', formatDate(purchase.startDate)],
          ['Valid until', formatDate(purchase.endDate)],
        ],
        button: { label: 'View confirmation', url: `${siteUrl()}/purchase/${payment.accessToken}` },
        footer: [contact.address, contact.phone, contact.email].filter(Boolean).join(' | '),
      }),
      attachments: [{ filename: `${payment.invoiceNumber}.pdf`, content: await invoicePdf({ payment, purchase, settings }) }],
    });
  };

  const guard = (promise) => promise.catch((error) => ({ status: 'failed', detail: error.message }));
  const [emailResult, whatsapp] = await Promise.all([
    guard(sendMail()),
    guard(
      sendWhatsAppTemplate(phone, [
        name, purchase.planSnapshot.name, formatINR(payment.amount), transactionId,
        formatDate(purchase.startDate), formatDate(purchase.endDate),
      ])
    ),
  ]);
  const at = new Date();
  const notifications = { email: { ...emailResult, at }, whatsapp: { ...whatsapp, at } };
  await MembershipPurchase.updateOne({ _id: purchaseId }, { notifications });
  return notifications;
}
