'use client';

import { LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/client-api';

const TRIES = 30;

export function PaymentPoller({ token, phone }) {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  const waiting = tries < TRIES;

  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(async () => {
      const result = await api(`/api/checkout/status?token=${token}`).catch(() => null);
      if (['paid', 'failed', 'cancelled'].includes(result?.status)) router.refresh();
      else setTries((n) => n + 1);
    }, tries === 0 ? 500 : 5000);
    return () => clearTimeout(timer);
  }, [tries, waiting, token, router]);

  return (
    <div role="status" className="grid justify-items-start gap-6">
      {waiting && <LoaderCircle className="size-12 animate-spin text-ember" aria-hidden />}
      <h1 className="display text-4xl sm:text-5xl">{waiting ? 'Confirming your payment' : 'Still waiting for your bank'}</h1>
      <p className="text-lg text-ash">
        {waiting
          ? 'This usually takes a few seconds. Please keep this page open and do not pay again.'
          : `Your bank has not confirmed the payment yet. We will email you when it does, and this page will show it too.${phone ? ` Questions? Call ${phone}.` : ''}`}
      </p>
      {!waiting && <Button size="lg" onClick={() => setTries(0)}>Check again</Button>}
    </div>
  );
}
