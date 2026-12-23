import { ButtonLink } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <main className="wrap grid min-h-dvh content-center gap-6">
      <h1 className="display text-5xl sm:text-7xl">This page has left the gym.</h1>
      <p className="max-w-md text-ash">The link may be old, or the plan may no longer be on sale.</p>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/">Go to the home page</ButtonLink>
        <ButtonLink href="/memberships" variant="outline">See membership plans</ButtonLink>
      </div>
    </main>
  );
}
