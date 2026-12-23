'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';

export default function ErrorPage({ error, reset }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="wrap grid min-h-dvh content-center justify-items-start gap-6">
      <h1 className="display text-4xl sm:text-6xl">That lift did not go up.</h1>
      <p className="max-w-md text-ash">The page could not load. This is usually temporary, so please try again.</p>
      <Button size="lg" onClick={reset}>Try again</Button>
    </main>
  );
}
