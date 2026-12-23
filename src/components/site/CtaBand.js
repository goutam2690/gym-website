import { ButtonLink } from '@/components/ui/Button';
import { Img } from '@/components/ui/Img';

export function CtaBand({ cta }) {
  return (
    <section className="relative isolate overflow-hidden bg-ember text-ink">
      {cta.image && (
        <div className="absolute inset-y-0 right-0 -z-10 hidden w-1/2 lg:block">
          <Img src={cta.image} alt="" fill sizes="50vw" className="object-cover mix-blend-multiply grayscale" />
          <div className="absolute inset-0 bg-gradient-to-r from-ember to-transparent" />
        </div>
      )}
      <div className="wrap py-20 sm:py-28">
        <h2 className="display max-w-3xl text-[clamp(2.25rem,5.5vw,4.5rem)]">{cta.title}</h2>
        <p className="mt-5 max-w-lg text-lg font-medium">{cta.text}</p>
        <ButtonLink href="/memberships" variant="dark" size="lg" className="mt-9 bg-ink hover:bg-iron">{cta.buttonLabel}</ButtonLink>
      </div>
    </section>
  );
}
