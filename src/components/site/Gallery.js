'use client';

import clsx from 'clsx';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Play, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Img } from '@/components/ui/Img';

const RATIOS = ['aspect-4/5', 'aspect-square', 'aspect-4/3', 'aspect-3/4', 'aspect-4/3', 'aspect-square'];

export function Gallery({ items, categories = [], filters = true }) {
  const [category, setCategory] = useState('All');
  const [index, setIndex] = useState(null);
  const used = categories.filter((c) => items.some((i) => i.category === c));
  const shown = category === 'All' ? items : items.filter((i) => i.category === category);

  return (
    <>
      {filters && (
        <div className="mb-10 flex flex-wrap gap-2" role="group" aria-label="Filter gallery">
          {['All', ...used].map((c) => (
            <button key={c} type="button" aria-pressed={c === category} onClick={() => setCategory(c)}
              className={clsx('min-h-11 border px-4 font-medium transition-colors', c === category ? 'border-ember bg-ember text-ink' : 'border-line text-ash hover:border-ash hover:text-chalk')}>
              {c}
            </button>
          ))}
        </div>
      )}
      {shown.length === 0 && <p className="border border-line p-10 text-center text-ash">Photos are on their way.</p>}
      <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
        {shown.map((item, i) => (
          <button key={item._id} type="button" onClick={() => setIndex(i)} aria-label={`Open ${item.title}`}
            className={clsx('group relative mb-4 block w-full overflow-hidden bg-iron', RATIOS[i % RATIOS.length])}>
            {item.type === 'video' && !item.poster?.url
              ? <video src={item.media.url} muted playsInline preload="metadata" className="absolute inset-0 size-full object-cover" />
              : <Img src={item.type === 'video' ? item.poster.url : item.media.url} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition duration-700 ease-lift group-hover:scale-105" />}
            {item.type === 'video' && <span className="absolute inset-0 grid place-items-center"><span className="grid size-16 place-items-center rounded-full bg-ember text-ink"><Play className="size-6 fill-current" aria-hidden /></span></span>}
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 to-transparent p-5 pt-14 text-left font-medium opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">{item.title}</span>
          </button>
        ))}
      </div>
      <AnimatePresence>{index !== null && shown[index] && <Lightbox items={shown} index={index} setIndex={setIndex} />}</AnimatePresence>
    </>
  );
}

function Lightbox({ items, index, setIndex }) {
  const dialog = useRef(null);
  const item = items[index];
  const step = useCallback((by) => setIndex((i) => (i + by + items.length) % items.length), [items.length, setIndex]);

  useEffect(() => {
    // Native modal dialog: focus trap, Escape and focus return come with it.
    const node = dialog.current;
    node.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      node.close();
      document.body.style.overflow = '';
    };
  }, []);

  const control = 'absolute z-10 grid size-12 place-items-center bg-ink/70 transition-colors hover:bg-ember hover:text-ink';
  return (
    <motion.dialog
      ref={dialog}
      aria-label={item.title}
      onCancel={(e) => { e.preventDefault(); setIndex(null); }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); }}
      onClick={(e) => e.target === e.currentTarget && setIndex(null)}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-ink/95 p-4 text-chalk sm:p-16"
    >
      <button type="button" className={clsx(control, 'top-4 right-4')} onClick={() => setIndex(null)} aria-label="Close"><X /></button>
      {items.length > 1 && (
        <>
          <button type="button" className={clsx(control, 'top-1/2 left-4 -translate-y-1/2')} onClick={() => step(-1)} aria-label="Previous"><ChevronLeft /></button>
          <button type="button" className={clsx(control, 'top-1/2 right-4 -translate-y-1/2')} onClick={() => step(1)} aria-label="Next"><ChevronRight /></button>
        </>
      )}
      <figure className="pointer-events-none flex h-full flex-col gap-4">
        <motion.div key={item._id} initial={{ scale: 0.97 }} animate={{ scale: 1 }} transition={{ duration: 0.25 }} className="relative min-h-0 flex-1">
          {item.type === 'video'
            ? <video src={item.media.url} poster={item.poster?.url || undefined} controls autoPlay playsInline className="pointer-events-auto mx-auto h-full max-w-full" />
            : <Img src={item.media.url} alt={item.title} fill sizes="100vw" className="object-contain" />}
        </motion.div>
        <figcaption className="text-center"><span className="font-medium">{item.title}</span> <span className="ml-2 text-ash tabular-nums">{index + 1} of {items.length}</span></figcaption>
      </figure>
    </motion.dialog>
  );
}
