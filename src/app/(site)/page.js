import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { CtaBand } from '@/components/site/CtaBand';
import { Gallery } from '@/components/site/Gallery';
import { Hero } from '@/components/site/Hero';
import { CountUp, Rise } from '@/components/site/Motion';
import { PlanCard } from '@/components/site/PlanCard';
import { ReviewCard } from '@/components/site/ReviewCard';
import { TrainerCard } from '@/components/site/TrainerCard';
import { Img } from '@/components/ui/Img';
import { activePlans, activeTrainers, approvedReviews, publishedGallery, siteSettings } from '@/lib/public-data';

/** Featured items first, topped up with the rest. */
const pick = (items, n) => [...items.filter((i) => i.isFeatured), ...items.filter((i) => !i.isFeatured)].slice(0, n);

const Heading = ({ title, href, link }) => (
  <div className="mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-4 sm:mb-14">
    <h2 className="display max-w-3xl text-[clamp(2rem,4.5vw,3.75rem)]">{title}</h2>
    {href && (
      <Link href={href} className="group inline-flex items-center gap-2 font-semibold hover:text-ember">
        {link} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
      </Link>
    )}
  </div>
);

export default async function HomePage() {
  const [settings, plans, trainers, gallery, reviews] = await Promise.all([
    siteSettings(), activePlans(), activeTrainers(), publishedGallery(), approvedReviews(),
  ]);
  const { hero, stats, about, facilities, cta } = settings;
  // Pick the popular plans, then show them in price-list order.
  const popular = pick(plans, 3).sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <>
      <Hero hero={hero} />

      {stats.length > 0 && (
        <section aria-label="The gym in numbers" className="border-b border-line">
          <dl className="wrap grid grid-cols-2 lg:grid-cols-4">
            {stats.slice(0, 4).map((s) => (
              <div key={s.label} className="flex flex-col-reverse gap-1 py-9 sm:py-12">
                <dt className="text-ash">{s.label}</dt>
                <dd className="display text-4xl sm:text-5xl"><CountUp value={s.value} suffix={s.suffix} /></dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {about.intro && (
        <section className="section wrap grid items-center gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
          <div>
            <h2 className="display text-[clamp(2rem,4.5vw,3.75rem)]">{about.title}</h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-chalk/85">{about.intro}</p>
            <ul className="mt-9 grid gap-5">
              {about.whyChoose.slice(0, 3).map((w) => (
                <li key={w.title} className="border-l-2 border-ember pl-5">
                  <h3 className="font-semibold">{w.title}</h3>
                  <p className="mt-1 text-ash">{w.text}</p>
                </li>
              ))}
            </ul>
            <Link href="/about" className="group mt-9 inline-flex items-center gap-2 font-semibold hover:text-ember">
              About the gym <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
          </div>
          {about.images[0] && (
            <Rise className="relative aspect-4/5 overflow-hidden bg-iron">
              <Img src={about.images[0]} alt="" fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
            </Rise>
          )}
        </section>
      )}

      {popular.length > 0 && (
        <section className="section border-y border-line bg-[#101012]">
          <div className="wrap">
            <Heading title="Pick your load" href="/memberships" link="Compare every plan" />
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {popular.map((p, i) => <Rise key={p._id} delay={i * 0.08}><PlanCard plan={p} compact /></Rise>)}
            </div>
          </div>
        </section>
      )}

      {facilities.length > 0 && (
        <section className="section wrap">
          <Heading title="What is on the floor" />
          <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {facilities.map((f) => (
              <article key={f.title} className="group">
                {f.image && (
                  <div className="relative mb-5 aspect-3/2 overflow-hidden bg-iron">
                    <Img src={f.image} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition duration-700 ease-lift group-hover:scale-105" />
                  </div>
                )}
                <h3 className="text-xl font-semibold">{f.title}</h3>
                <p className="mt-2 leading-relaxed text-ash">{f.text}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {trainers.length > 0 && (
        <section className="section border-t border-line">
          <div className="wrap">
            <Heading title="Coaches who watch your form" href="/trainers" link="Meet the whole team" />
            <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {pick(trainers, 4).map((t) => <TrainerCard key={t._id} trainer={t} />)}
            </div>
          </div>
        </section>
      )}

      {gallery.length > 0 && (
        <section className="section wrap border-t border-line">
          <Heading title="Inside the gym" href="/gallery" link="Open the gallery" />
          <Gallery items={gallery.slice(0, 6)} filters={false} />
        </section>
      )}

      {reviews.length > 0 && (
        <section className="section border-t border-line">
          <div className="wrap">
            <Heading title="From the people who train here" href="/reviews" link="Read all reviews" />
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {pick(reviews, 3).map((r) => <ReviewCard key={r._id} review={r} />)}
            </div>
          </div>
        </section>
      )}

      <CtaBand cta={cta} />
    </>
  );
}
