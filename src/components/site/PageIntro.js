import { Img } from '@/components/ui/Img';

export function PageIntro({ title, text, image }) {
  return (
    <section className="relative isolate overflow-hidden border-b border-line bg-coal">
      {image && (
        <>
          <Img src={image} alt="" fill priority sizes="100vw" className="-z-20 object-cover" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/80 to-ink/35" />
        </>
      )}
      <div className="wrap flex min-h-80 flex-col justify-end pt-36 pb-14 sm:min-h-104 sm:pb-18">
        <h1 className="display max-w-4xl text-[clamp(2.5rem,6.5vw,5.25rem)]">{title}</h1>
        {text && <p className="mt-5 max-w-xl text-lg leading-relaxed text-chalk/80">{text}</p>}
      </div>
    </section>
  );
}
