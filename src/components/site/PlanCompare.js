'use client';

import clsx from 'clsx';
import { Check, Minus } from 'lucide-react';
import { useState } from 'react';
import { ButtonLink } from '@/components/ui/Button';
import { durationLabel } from '@/lib/membership';
import { formatINR } from '@/lib/money';
import { planPrice } from '@/lib/pricing';

const MAX = 3;
const months = (p) => (p.durationUnit === 'years' ? p.durationValue * 12 : p.durationUnit === 'days' ? p.durationValue / 30 : p.durationValue);
const Yes = ({ on }) =>
  on ? <><Check className="size-5 text-ember" aria-hidden /><span className="sr-only">Included</span></>
     : <><Minus className="size-5 text-ash/60" aria-hidden /><span className="sr-only">Not included</span></>;

export function PlanCompare({ plans }) {
  const [ids, setIds] = useState(() => {
    const featured = plans.filter((p) => p.isFeatured);
    return [...featured, ...plans.filter((p) => !p.isFeatured)].slice(0, MAX).map((p) => p._id);
  });
  const chosen = plans.filter((p) => ids.includes(p._id));
  const benefits = [...new Set(chosen.flatMap((p) => p.benefits))];
  const facilities = [...new Set(chosen.flatMap((p) => p.facilities))];

  const toggle = (id) =>
    setIds((now) => (now.includes(id) ? (now.length > 2 ? now.filter((x) => x !== id) : now) : [...now, id].slice(-MAX)));

  const row = (label, render) => (
    <tr key={label} className="border-t border-line">
      <th scope="row" className="sticky left-0 z-10 w-40 bg-ink py-4 pr-4 text-left align-top font-normal text-ash sm:w-64">{label}</th>
      {chosen.map((p) => <td key={p._id} className="min-w-40 px-4 py-4 align-top">{render(p)}</td>)}
    </tr>
  );

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Plans to compare">
        {plans.map((p) => (
          <button
            key={p._id}
            type="button"
            aria-pressed={ids.includes(p._id)}
            onClick={() => toggle(p._id)}
            className={clsx('min-h-11 border px-4 font-medium transition-colors', ids.includes(p._id) ? 'border-ember bg-ember text-ink' : 'border-line text-ash hover:border-ash hover:text-chalk')}
          >
            {p.name}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-ash">Choose two or three plans.</p>
      <div className="mt-8 overflow-x-auto" tabIndex={0} role="region" aria-label="Plan comparison">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-ink"><span className="sr-only">Feature</span></th>
              {chosen.map((p) => <th key={p._id} scope="col" className="display px-4 pb-5 text-left text-xl">{p.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {row('Price', (p) => <span className="text-lg font-semibold tabular-nums">{formatINR(planPrice(p))}</span>)}
            {row('Duration', (p) => durationLabel(p.durationValue, p.durationUnit))}
            {row('Works out to', (p) => (months(p) >= 1 ? `${formatINR(Math.round(planPrice(p) / months(p)))} a month` : '-'))}
            {row('Personal training', (p) => (p.personalTraining ? p.personalTrainingNote || 'Included' : <Yes on={false} />))}
            {benefits.map((b) => row(b, (p) => <Yes on={p.benefits.includes(b)} />))}
            {facilities.map((f) => row(`${f} access`, (p) => <Yes on={p.facilities.includes(f)} />))}
            {row('', (p) => <ButtonLink href={`/checkout/${p.slug}`} aria-label={`Join now with the ${p.name} plan`}>Join now</ButtonLink>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
