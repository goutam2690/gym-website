'use client';

import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { CircleCheck, TriangleAlert, X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from './Modal';

const FeedbackContext = createContext(null);
/** { toast.success(text), toast.error(text), confirm({title, text, action, danger}) -> Promise<boolean> } */
export const useFeedback = () => useContext(FeedbackContext);

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [question, setQuestion] = useState(null);
  const nextId = useRef(0);
  const tray = useRef(null);

  // Dialogs live in the browser's top layer. Re-opening the tray as a popover puts new toasts above them.
  useEffect(() => {
    const node = tray.current;
    if (!toasts.length || !node?.showPopover) return;
    if (node.matches(':popover-open')) node.hidePopover();
    node.showPopover();
  }, [toasts]);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const value = useMemo(() => {
    const push = (kind) => (text) => {
      const id = ++nextId.current;
      setToasts((list) => [...list.slice(-3), { id, kind, text }]);
      setTimeout(() => dismiss(id), kind === 'error' ? 8000 : 4000);
    };
    return {
      toast: { success: push('success'), error: push('error') },
      confirm: (options) => new Promise((resolve) => setQuestion({ ...options, resolve })),
    };
  }, [dismiss]);

  const answer = (result) => {
    question.resolve(result);
    setQuestion(null);
  };

  return (
    <MotionConfig reducedMotion="user">
      <FeedbackContext.Provider value={value}>
        {children}
        {question && (
          <Modal title={question.title} onClose={() => answer(false)} size="sm">
            <p className="leading-relaxed text-ash">{question.text}</p>
            <div className="mt-7 flex flex-wrap justify-end gap-3">
              <Button variant="dark" onClick={() => answer(false)}>Keep as is</Button>
              <Button variant={question.danger ? 'danger' : 'solid'} onClick={() => answer(true)}>{question.action}</Button>
            </div>
          </Modal>
        )}
        <div ref={tray} popover="manual" className="pointer-events-none fixed inset-x-4 top-auto bottom-4 m-0 h-auto w-auto flex-col items-end gap-2 overflow-visible border-0 bg-transparent p-0 text-chalk open:flex" role="status" aria-live="polite">
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.div key={t.id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 24 }}
                className="pointer-events-auto flex w-full max-w-sm items-start gap-3 border border-line bg-iron p-4 shadow-2xl shadow-black/50">
                {t.kind === 'success' ? <CircleCheck className="size-5 shrink-0 text-good" aria-hidden /> : <TriangleAlert className="size-5 shrink-0 text-bad" aria-hidden />}
                <p className="flex-1 text-sm leading-relaxed">{t.text}</p>
                <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-ash hover:text-chalk"><X className="size-4" /></button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </FeedbackContext.Provider>
    </MotionConfig>
  );
}
