'use client';

import clsx from 'clsx';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ButtonLink } from '@/components/ui/Button';
import { NAV } from './nav';
import { Wordmark } from './Wordmark';

export function Header({ siteName, logoUrl }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <header
      className={clsx(
        'fixed inset-x-0 top-0 z-40 transition-colors duration-300',
        open ? 'bg-ink' : scrolled ? 'border-b border-line/70 bg-ink/85 backdrop-blur-lg' : 'bg-gradient-to-b from-ink/80 to-transparent'
      )}
    >
      <div className="wrap flex h-18 items-center justify-between gap-6">
        <Link href="/" onClick={() => setOpen(false)} aria-label={`${siteName} home`}>
          <Wordmark name={siteName} logoUrl={logoUrl} />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          {NAV.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? 'page' : undefined}
              className="relative py-2 text-[0.95rem] text-chalk/80 transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:bg-ember after:transition-transform after:duration-300 hover:text-chalk hover:after:scale-x-100 aria-[current=page]:text-chalk aria-[current=page]:after:scale-x-100"
            >
              {label}
            </Link>
          ))}
          <ButtonLink href="/memberships">Join now</ButtonLink>
        </nav>
        <button
          type="button"
          className="-mr-2 grid size-11 place-items-center lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-nav"
            aria-label="Main"
            className="wrap flex h-[calc(100dvh-4.5rem)] flex-col overflow-y-auto bg-ink pb-8 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            {[...NAV, ['/faqs', 'FAQs']].map(([href, label]) => (
              <Link key={href} href={href} onClick={() => setOpen(false)} className="display border-b border-line py-4 text-3xl aria-[current=page]:text-ember" aria-current={pathname === href ? 'page' : undefined}>
                {label}
              </Link>
            ))}
            <ButtonLink href="/memberships" size="lg" className="mt-8" onClick={() => setOpen(false)}>Join now</ButtonLink>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
