import { PageIntro } from '@/components/site/PageIntro';
import { TrainerCard } from '@/components/site/TrainerCard';
import { pageMetadata } from '@/lib/page-metadata';
import { activeTrainers } from '@/lib/public-data';

export const generateMetadata = pageMetadata('trainers', 'Trainers');

export default async function TrainersPage() {
  const trainers = await activeTrainers();
  return (
    <>
      <PageIntro title="Your coaches" text="Certified, on the floor, and happy to be asked." />
      <section className="section wrap">
        {trainers.length
          ? <div className="grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">{trainers.map((t) => <TrainerCard key={t._id} trainer={t} detailed />)}</div>
          : <p className="border border-line p-10 text-center text-ash">Trainer profiles are coming soon.</p>}
      </section>
    </>
  );
}
