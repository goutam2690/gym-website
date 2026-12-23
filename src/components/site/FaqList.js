'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { useState } from 'react';

export function FaqList({ faqs }) {
  const [open, setOpen] = useState(faqs[0]?._id ?? null);
  return (
    <div className="border-t border-line">
      {faqs.map((faq) => {
        const isOpen = open === faq._id;
        return (
          <div key={faq._id} className="border-b border-line">
            <h3>
              <button type="button" aria-expanded={isOpen} aria-controls={`faq-${faq._id}`} id={`faq-q-${faq._id}`} onClick={() => setOpen(isOpen ? null : faq._id)}
                className="flex w-full items-center justify-between gap-6 py-6 text-left text-lg font-semibold transition-colors hover:text-ember">
                {faq.question}
                <Plus className={`size-5 shrink-0 text-ember transition-transform duration-300 ${isOpen ? 'rotate-45' : ''}`} aria-hidden />
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div id={`faq-${faq._id}`} role="region" aria-labelledby={`faq-q-${faq._id}`} initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }} className="overflow-hidden">
                  <p className="max-w-2xl pb-7 leading-relaxed whitespace-pre-line text-ash">{faq.answer}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
