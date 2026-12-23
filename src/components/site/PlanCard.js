import clsx from 'clsx';
import { Check } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { durationLabel } from '@/lib/membership';
import { formatINR } from '@/lib/money';
import { planPrice } from '@/lib/pricing';
import { LoadedBar, platesFor } from './LoadedBar';

export function PlanCard({ plan, compact = false }) {
  const price = planPrice(plan);
  const saving = plan.originalPrice - price;
  const points = compact ? plan.benefits.slice(0, 4) : plan.benefits;
  return (
    <article
      className={clsx(
        'group flex h-full flex-col border p-7 transition-colors duration-300',
        plan.isFeatured ? 'border-ember bg-iron' : 'border-line bg-coal hover:border-ash/60'
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <LoadedBar plates={platesFor(plan)} className="h-9 w-auto transition-transform duration-500 ease-lift group-hover:-translate-y-1" />
        {plan.isFeatured && <span className="bg-ember px-2.5 py-1 text-sm font-semibold text-ink">Most popular</span>}
      </div>
      <h3 className="display mt-7 text-2xl">{plan.name}</h3>
      <p className="mt-1 text-ash">{durationLabel(plan.durationValue, plan.durationUnit)}</p>
      <div className="mt-6 flex flex-wrap items-baseline gap-x-3">
        <span className="display text-4xl tabular-nums">{formatINR(price)}</span>
        {saving > 0 && (
          <s className="text-ash tabular-nums"><span className="sr-only">Original price </span>{formatINR(plan.originalPrice)}</s>
        )}
      </div>
      {saving > 0 && <p className="mt-1 text-sm font-medium text-good">You save {formatINR(saving)}</p>}
      {plan.description && <p className="mt-5 leading-relaxed text-ash">{plan.description}</p>}
      <ul className="mt-6 mb-8 grid gap-2.5">
        {points.map((b) => (
          <li key={b} className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-ember" aria-hidden />{b}</li>
        ))}
        {!compact && plan.facilities.length > 0 && <li className="mt-2 text-sm leading-relaxed text-ash">Access to {plan.facilities.join(', ')}</li>}
        {!compact && (
          <li className="text-sm text-ash">
            {plan.personalTraining ? `Personal training: ${plan.personalTrainingNote || 'included'}` : 'Personal training is available separately'}
          </li>
        )}
      </ul>
      <ButtonLink href={`/checkout/${plan.slug}`} variant={plan.isFeatured ? 'solid' : 'outline'} size="lg" className="mt-auto" aria-label={`Join now with the ${plan.name} plan`}>
        Join now
      </ButtonLink>
    </article>
  );
}
