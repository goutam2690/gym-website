'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { ButtonLink } from '@/components/ui/Button';
import { Img } from '@/components/ui/Img';

const ease = [0.2, 0.8, 0.2, 1];

export function Hero({ hero }) {
  const [slide, setSlide] = useState(0);
  const { images, videoUrl } = hero;

  useEffect(() => {
    if (videoUrl || images.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setSlide((s) => (s + 1) % images.length), 7000);
    return () => clearInterval(timer);
  }, [images.length, videoUrl]);

  return (
    <section className="relative isolate flex min-h-[min(100dvh,60rem)] flex-col justify-end overflow-hidden">
      <div className="absolute inset-0 -z-20 bg-coal">
        {videoUrl ? (
          <video src={videoUrl} poster={images[0] || undefined} autoPlay muted loop playsInline className="size-full object-cover" />
        ) : (
          <AnimatePresence initial={false}>
            <motion.div key={slide} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.2 }}>
              <motion.div className="absolute inset-0" initial={{ scale: 1.08 }} animate={{ scale: 1 }} transition={{ duration: 7, ease: 'easeOut' }}>
                <Img src={images[slide]} alt="" fill priority={slide === 0} sizes="100vw" className="object-cover object-[60%_30%]" />
              </motion.div>
            </motion.div>
          </AnimatePresence>
        )}
      </div>
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/45 to-ink/20" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink/75 to-transparent" />
      <div className="wrap pt-32 pb-14 sm:pb-20">
        <h1 className="display max-w-5xl text-[clamp(3rem,9vw,8rem)] leading-[0.92]">
          <span className="block overflow-hidden pb-[0.12em]">
            <motion.span className="block" initial={{ y: '40%' }} animate={{ y: 0 }} transition={{ duration: 0.9, ease }}>{hero.title}</motion.span>
          </span>
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-chalk/85 sm:text-xl">{hero.subtitle}</p>
        <div className="mt-9 flex flex-wrap gap-3">
          <ButtonLink href="/memberships" size="lg">{hero.primaryLabel}</ButtonLink>
          <ButtonLink href="/memberships#compare" size="lg" variant="outline">{hero.secondaryLabel}</ButtonLink>
        </div>
      </div>
    </section>
  );
}
