import { Img } from '@/components/ui/Img';

const years = (n) => `${n} ${n === 1 ? 'year' : 'years'} coaching`;

export function TrainerCard({ trainer, detailed = false }) {
  return (
    <article className="group">
      <div className="relative aspect-4/5 overflow-hidden bg-iron">
        {trainer.image?.url ? (
          <Img src={trainer.image.url} alt={trainer.name} fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" className="object-cover grayscale transition duration-700 ease-lift group-hover:scale-[1.04] group-hover:grayscale-0" />
        ) : (
          <span className="display grid h-full place-items-center text-7xl text-line" aria-hidden>{trainer.name[0]}</span>
        )}
      </div>
      <h3 className="display mt-5 text-xl">{trainer.name}</h3>
      <p className="mt-1 text-ember">{trainer.designation}</p>
      <p className="mt-1 text-sm text-ash">{[trainer.experienceYears > 0 && years(trainer.experienceYears), !detailed && trainer.specializations[0]].filter(Boolean).join(', ')}</p>
      {detailed && (
        <div className="mt-4 grid gap-4">
          {trainer.bio && <p className="leading-relaxed text-chalk/85">{trainer.bio}</p>}
          <dl className="grid gap-3 text-sm">
            {trainer.specializations.length > 0 && <div><dt className="text-ash">Specializes in</dt><dd className="mt-0.5">{trainer.specializations.join(', ')}</dd></div>}
            {trainer.certifications.length > 0 && <div><dt className="text-ash">Certifications</dt><dd className="mt-0.5">{trainer.certifications.join(', ')}</dd></div>}
          </dl>
        </div>
      )}
    </article>
  );
}
