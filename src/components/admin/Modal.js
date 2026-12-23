'use client';

import clsx from 'clsx';
import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';

const SIZES = { sm: 'max-w-md', md: 'max-w-2xl', lg: 'max-w-4xl' };

export function Modal({ title, onClose, size = 'md', children }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose(); } }}
      className={clsx('m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] overflow-y-auto border border-line bg-coal p-0 text-chalk backdrop:bg-black/70', SIZES[size])}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-coal px-6 py-4">
        <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 grid size-9 place-items-center text-ash hover:text-chalk"><X className="size-5" /></button>
      </div>
      <div className="p-6">{children}</div>
    </dialog>
  );
}
