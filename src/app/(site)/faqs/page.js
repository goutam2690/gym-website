import { FaqList } from '@/components/site/FaqList';
import { PageIntro } from '@/components/site/PageIntro';
import { ButtonLink } from '@/components/ui/Button';
import { activeFaqs } from '@/lib/public-data';

export const metadata = { title: 'Frequently asked questions' };

export default async function FaqsPage() {
  const faqs = await activeFaqs();
  const groups = [...new Set(faqs.map((f) => f.category || 'General'))];
  return (
    <>
      <PageIntro title="Questions, answered" />
      <section className="section wrap grid gap-16">
        {groups.map((g) => (
          <div key={g} className="grid gap-6 lg:grid-cols-[1fr_2.2fr]">
            <h2 className="display text-3xl">{g}</h2>
            <FaqList faqs={faqs.filter((f) => (f.category || 'General') === g)} />
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-6 border border-line bg-coal p-8">
          <p className="text-lg">Need something else? Send us a message.</p>
          <ButtonLink href="/contact">Contact the gym</ButtonLink>
        </div>
      </section>
    </>
  );
}
