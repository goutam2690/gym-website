'use client';

import clsx from 'clsx';
import {
  BadgeCheck, CalendarCheck, ChartColumn, CircleHelp, CreditCard, Dumbbell, ExternalLink, Images, KeyRound, LayoutDashboard, LogOut,
  Menu, MessageSquare, Quote, ScrollText, Settings, Ticket, UserCog, Users, X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useState } from 'react';
import { api } from '@/lib/client-api';
import { can } from '@/lib/permissions';
import { Wordmark } from '@/components/site/Wordmark';
import { humanize } from './Bits';
import { FeedbackProvider } from './Feedback';

const NAV = [
  ['', [['/admin', 'Dashboard', LayoutDashboard, 'dashboard'], ['/admin/reports', 'Reports', ChartColumn, 'reports']]],
  ['Members', [
    ['/admin/customers', 'Customers', Users, 'customers.read'],
    ['/admin/purchases', 'Memberships', BadgeCheck, 'purchases.read'],
    ['/admin/attendance', 'Attendance', CalendarCheck, 'attendance'],
    ['/admin/enquiries', 'Enquiries', MessageSquare, 'enquiries'],
  ]],
  ['Sales', [
    ['/admin/payments', 'Payments', CreditCard, 'finance.read'],
    ['/admin/plans', 'Plans', Dumbbell, 'plans'],
    ['/admin/coupons', 'Coupons', Ticket, 'coupons'],
  ]],
  ['Website', [
    ['/admin/content', 'Website content', Settings, 'settings'],
    ['/admin/trainers', 'Trainers', UserCog, 'content'],
    ['/admin/gallery', 'Gallery', Images, 'content'],
    ['/admin/reviews', 'Reviews', Quote, 'reviews'],
    ['/admin/faqs', 'FAQs', CircleHelp, 'content'],
  ]],
  ['System', [['/admin/staff', 'Staff accounts', KeyRound, 'staff'], ['/admin/logs', 'Activity log', ScrollText, 'logs']]],
];

const AdminContext = createContext(null);
export const useAdmin = () => useContext(AdminContext);

export function AdminShell({ admin, siteName, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const logout = async () => {
    await api('/api/admin/auth/logout', { method: 'POST' }).catch(() => {});
    router.replace('/admin/login');
    router.refresh();
  };
  const itemClass = 'flex min-h-10 items-center gap-3 px-3 text-[0.95rem] text-ash transition-colors hover:bg-iron hover:text-chalk';

  return (
    <AdminContext.Provider value={admin}>
      <FeedbackProvider>
        <div className="lg:grid lg:grid-cols-[15.5rem_1fr]">
          <div className="sticky top-0 z-30 flex h-15 items-center justify-between border-b border-line bg-ink px-4 lg:hidden">
            <Wordmark name={siteName} />
            <button type="button" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)} className="grid size-10 place-items-center"><Menu /></button>
          </div>
          {open && <button type="button" aria-label="Close menu" className="fixed inset-0 z-40 bg-black/70 lg:hidden" onClick={() => setOpen(false)} />}
          <aside className={clsx('fixed inset-y-0 left-0 z-50 flex w-68 flex-col overflow-y-auto border-r border-line bg-ink p-4 transition-[transform,visibility] duration-300 ease-lift lg:visible lg:sticky lg:top-0 lg:h-dvh lg:w-auto lg:translate-x-0', open ? 'translate-x-0' : 'invisible -translate-x-full')}>
            <div className="mb-5 flex items-center justify-between px-3 pt-2">
              <Wordmark name={siteName} />
              <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="lg:hidden"><X /></button>
            </div>
            <nav aria-label="Admin" className="flex-1">
              {NAV.map(([group, items]) => {
                const visible = items.filter(([, , , permission]) => can(admin, permission));
                return visible.length > 0 && (
                  <div key={group || 'main'} className="mb-4">
                    {group && <p className="px-3 pb-1.5 text-sm font-semibold text-chalk">{group}</p>}
                    {visible.map(([href, label, Icon]) => (
                      <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={pathname === href ? 'page' : undefined} className={clsx(itemClass, 'aria-[current=page]:bg-ember aria-[current=page]:font-semibold aria-[current=page]:text-ink')}>
                        <Icon className="size-4.5" aria-hidden />{label}
                      </Link>
                    ))}
                  </div>
                );
              })}
            </nav>
            <div className="border-t border-line pt-3">
              <a href="/" target="_blank" className={itemClass}><ExternalLink className="size-4.5" aria-hidden />View website</a>
              <Link href="/admin/account" onClick={() => setOpen(false)} className={clsx(itemClass, 'py-2')}>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-iron font-semibold text-chalk" aria-hidden>{admin.name[0]}</span>
                <span className="min-w-0"><span className="block truncate text-chalk">{admin.name}</span><span className="block text-sm">{admin.role === 'superadmin' ? 'Super admin' : humanize(admin.role)}</span></span>
              </Link>
              <button type="button" onClick={logout} className={clsx(itemClass, 'w-full')}><LogOut className="size-4.5" aria-hidden />Sign out</button>
            </div>
          </aside>
          <main className="min-w-0 px-4 py-7 sm:px-7 lg:px-9 lg:py-9">{children}</main>
        </div>
      </FeedbackProvider>
    </AdminContext.Provider>
  );
}
