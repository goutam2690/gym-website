import { CtaBand } from '@/components/site/CtaBand';
import { PageIntro } from '@/components/site/PageIntro';
import { Img } from '@/components/ui/Img';
import { pageMetadata } from '@/lib/page-metadata';
import { siteSettings } from '@/lib/public-data';

export const generateMetadata = pageMetadata('about', 'About us');
const h2 = 'display text-[clamp(1.9rem,4vw,3.25rem)]';

export default async function AboutPage() {
  const { about, facilities, cta } = await siteSettings();
  return (
    <>
      <PageIntro title={about.title} text={about.intro} image={about.images[1] || about.images[0]} />

      {about.story && (
        <section className="section wrap grid gap-12 lg:grid-cols-2 lg:gap-20">
          <div>
            <h2 className={h2}>Our story</h2>
            <p className="mt-6 max-w-[62ch] text-lg leading-relaxed whitespace-pre-line text-chalk/85">{about.story}</p>
          </div>
          {about.images[0] && (
            <div className="relative min-h-96 overflow-hidden bg-iron">
              <Img src={about.images[0]} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
            </div>
          )}
        </section>
      )}

      {(about.mission || about.vision) && (
        <section className="border-y border-line bg-coal">
          <div className="wrap grid lg:grid-cols-2">
            {[['Mission', about.mission], ['Vision', about.vision]].filter(([, t]) => t).map(([title, text], i) => (
              <div key={title} className={`py-14 sm:py-20 ${i ? 'border-t border-line lg:border-t-0 lg:border-l lg:pl-16' : 'lg:pr-16'}`}>
                <h2 className="display text-3xl">{title}</h2>
                <p className="mt-5 text-lg leading-relaxed text-chalk/85">{text}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {about.whyChoose.length > 0 && (
        <section className="section wrap">
          <h2 className={h2}>Why people stay</h2>
          <div className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2">
            {about.whyChoose.map((w) => (
              <div key={w.title} className="border-l-2 border-ember pl-6">
                <h3 className="text-xl font-semibold">{w.title}</h3>
                <p className="mt-2 leading-relaxed text-ash">{w.text}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {(facilities.length > 0 || about.equipment.length > 0) && (
        <section className="section border-t border-line">
          <div className="wrap grid gap-14 lg:grid-cols-2 lg:gap-20">
            {facilities.length > 0 && (
              <div>
                <h2 className={h2}>Facilities</h2>
                <dl className="mt-9">
                  {facilities.map((f) => (
                    <div key={f.title} className="border-t border-line py-5">
                      <dt className="font-semibold">{f.title}</dt>
                      <dd className="mt-1 text-ash">{f.text}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            {about.equipment.length > 0 && (
              <div>
                <h2 className={h2}>Equipment</h2>
                <ul className="mt-9">
                  {about.equipment.map((e) => <li key={e} className="border-t border-line py-5">{e}</li>)}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {about.achievements.length > 0 && (
        <section className="section border-t border-line bg-coal">
          <div className="wrap">
            <h2 className={h2}>What we are proud of</h2>
            <div className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
              {about.achievements.map((a) => (
                <div key={a.title}>
                  <h3 className="display text-2xl text-ember">{a.title}</h3>
                  <p className="mt-3 leading-relaxed text-ash">{a.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      <CtaBand cta={cta} />
    </>
  );
}
