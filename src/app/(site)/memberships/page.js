import { PageIntro } from '@/components/site/PageIntro';
import { PlanCard } from '@/components/site/PlanCard';
import { PlanCompare } from '@/components/site/PlanCompare';
import { FaqList } from '@/components/site/FaqList';
import { ButtonLink } from '@/components/ui/Button';
import { pageMetadata } from '@/lib/page-metadata';
import { activeFaqs, activePlans, siteSettings } from '@/lib/public-data';

export const generateMetadata = pageMetadata('memberships', 'Membership plans');

export default async function MembershipsPage() {
  const [plans, faqs, { business }] = await Promise.all([activePlans(), activeFaqs(), siteSettings()]);
  const taxNote = !business.taxEnabled ? '' : business.taxInclusive ? ` Prices include ${business.taxLabel}.` : ` ${business.taxRate}% ${business.taxLabel} is added at checkout.`;
  return (
    <>
      <PageIntro title="Membership plans" text={`Longer plans cost less per month. Pay online and your membership is confirmed in minutes.${taxNote}`} />
      <section className="section wrap">
        {plans.length ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{plans.map((p) => <PlanCard key={p._id} plan={p} />)}</div>
        ) : (
          <div className="border border-line p-10 text-center">
            <p className="text-lg">New plans are being set up. Contact us and we will help you join.</p>
            <ButtonLink href="/contact" className="mt-6">Contact the gym</ButtonLink>
          </div>
        )}
      </section>
      {plans.length > 1 && (
        <section id="compare" className="section scroll-mt-16 border-t border-line">
          <div className="wrap">
            <h2 className="display mb-8 text-[clamp(1.9rem,4vw,3.25rem)]">Compare plans</h2>
            <PlanCompare plans={plans} />
          </div>
        </section>
      )}
      {faqs.length > 0 && (
        <section className="section border-t border-line">
          <div className="wrap grid gap-10 lg:grid-cols-[1fr_1.6fr]">
            <h2 className="display text-[clamp(1.9rem,4vw,3.25rem)]">Before you join</h2>
            <FaqList faqs={faqs.slice(0, 5)} />
          </div>
        </section>
      )}
    </>
  );
}
