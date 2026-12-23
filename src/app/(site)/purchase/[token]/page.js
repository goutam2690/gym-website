import { CircleCheck, CircleX, Download } from 'lucide-react';
import { notFound } from 'next/navigation';
import { PaymentPoller } from '@/components/site/PaymentPoller';
import { ButtonLink } from '@/components/ui/Button';
import { formatDate } from '@/lib/dates';
import { durationLabel } from '@/lib/membership';
import { formatINR } from '@/lib/money';
import { siteSettings } from '@/lib/public-data';
import { MembershipPlan, MembershipPurchase, Payment } from '@/models';

export const metadata = { title: 'Your membership', robots: { index: false, follow: false } };

export default async function PurchasePage({ params }) {
  const { token } = await params;
  const settings = await siteSettings();
  const payment = await Payment.findOne({ accessToken: String(token) }).lean();
  if (!payment) notFound();
  const { contact } = settings;

  if (!payment.purchase) {
    const plan = await MembershipPlan.findById(payment.plan).select('slug').lean();
    const stopped = ['failed', 'cancelled'].includes(payment.status);
    return (
      <div className="wrap grid min-h-[80dvh] max-w-3xl content-center gap-6 pt-32 pb-24">
        {stopped ? (
          <>
            <CircleX className="size-12 text-bad" aria-hidden />
            <h1 className="display text-4xl sm:text-5xl">{payment.status === 'failed' ? 'Payment did not go through' : 'Payment was cancelled'}</h1>
            <p className="text-lg text-ash">No membership has been created. If your bank shows a charge, it is normally reversed automatically within a few working days.</p>
            <div className="flex flex-wrap gap-3">
              {plan && <ButtonLink href={`/checkout/${plan.slug}`} size="lg">Try again</ButtonLink>}
              <ButtonLink href="/contact" size="lg" variant="outline">Contact the gym</ButtonLink>
            </div>
          </>
        ) : <PaymentPoller token={token} phone={contact.phone} />}
      </div>
    );
  }

  const purchase = await MembershipPurchase.findById(payment.purchase).lean();
  const refunded = ['refunded', 'partially_refunded'].includes(payment.status);
  const rows = [
    ['Name', payment.customerSnapshot.name],
    ['Membership plan', `${purchase.planSnapshot.name}, ${durationLabel(purchase.planSnapshot.durationValue, purchase.planSnapshot.durationUnit)}`],
    ['Amount paid', formatINR(payment.amount)],
    ...(refunded ? [['Refunded', formatINR(payment.refundedAmount)]] : []),
    ['Transaction ID', payment.razorpayPaymentId || payment.invoiceNumber],
    ['Purchase date', formatDate(payment.paidAt)],
    ['Membership starts', formatDate(purchase.startDate)],
    ['Valid until', formatDate(purchase.endDate)],
  ];
  return (
    <div className="wrap pt-32 pb-24">
      <div className="grid items-start gap-14 lg:grid-cols-[1.2fr_1fr] lg:gap-20">
        <div>
          <CircleCheck className="size-14 text-good" aria-hidden />
          <h1 className="display mt-6 text-[clamp(2.5rem,6vw,5rem)]">Payment successful. You are in.</h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-ash">
            {purchase.status === 'cancelled'
              ? 'This membership has since been cancelled. Contact the gym with any questions.'
              : 'Give your name or mobile number at the front desk on your first visit. Your confirmation is also on its way to you.'}
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <a href={`/api/invoice/${token}`} download className="inline-flex min-h-14 items-center gap-2 bg-ember px-8 font-semibold text-ink transition hover:bg-ember-hot active:scale-[0.97]">
              <Download className="size-5" aria-hidden />Download invoice
            </a>
            <ButtonLink href="/" size="lg" variant="outline">Back to the website</ButtonLink>
          </div>
          <address className="mt-12 grid gap-1.5 border-l-2 border-ember pl-5 not-italic">
            <span className="font-semibold">{settings.general.siteName}</span>
            <span className="text-ash">{contact.address}</span>
            {contact.phone && <a className="hover:text-ember" href={`tel:${contact.phone.replace(/\s/g, '')}`}>{contact.phone}</a>}
            {contact.email && <a className="hover:text-ember" href={`mailto:${contact.email}`}>{contact.email}</a>}
          </address>
        </div>
        <dl className="border border-line bg-coal px-7 py-3">
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-line py-4 last:border-0">
              <dt className="text-ash">{label}</dt>
              <dd className="font-semibold break-all tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
