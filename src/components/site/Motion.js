'use client';

import { MotionConfig, animate, motion, useInView, useReducedMotion } from 'framer-motion';
import { useEffect, useRef } from 'react';

export const MotionProvider = ({ children }) => <MotionConfig reducedMotion="user">{children}</MotionConfig>;

/** A short lift as a group of cards enters the viewport. Text is never hidden: only position moves. */
export function Rise({ children, delay = 0, className }) {
  return (
    <motion.div
      className={className}
      initial={{ y: 36 }}
      whileInView={{ y: 0 }}
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={{ duration: 0.7, delay, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}

export const PageFade = ({ children }) => (
  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
    {children}
  </motion.div>
);

/** Counts up once when seen; the final number is in the HTML from the start. */
export function CountUp({ value, suffix = '' }) {
  const ref = useRef(null);
  const seen = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  const format = (n) => Math.round(n).toLocaleString('en-IN') + suffix;

  useEffect(() => {
    if (!seen || reduced || !ref.current) return;
    const node = ref.current;
    const controls = animate(0, value, {
      duration: 1.4,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (n) => {
        node.textContent = Math.round(n).toLocaleString('en-IN') + suffix;
      },
    });
    return () => controls.stop();
  }, [seen, reduced, value, suffix]);

  return <span ref={ref} className="tabular-nums">{format(value)}</span>;
}
