import { notFound } from 'next/navigation';
import { CheckoutForm } from '@/components/site/CheckoutForm';
import { planBySlug, siteSettings } from '@/lib/public-data';
import { computePricing } from '@/lib/pricing';

export const metadata = { title: 'Checkout', robots: { index: false } };

export default async function CheckoutPage({ params }) {
  const { slug } = await params;
  const [plan, settings] = await Promise.all([planBySlug(slug), siteSettings()]);
  if (!plan) notFound();
  return (
    <div className="wrap pt-32 pb-24">
      <h1 className="display text-[clamp(2.25rem,5vw,4rem)]">Join the gym</h1>
      <CheckoutForm
        plan={plan}
        initialPricing={computePricing({ plan, business: settings.business })}
        couponsEnabled={settings.business.couponsEnabled}
        contact={{ phone: settings.contact.phone }}
      />
    </div>
  );
}
