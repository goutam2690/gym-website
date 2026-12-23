'use client';

import clsx from 'clsx';
import { ChevronLeft, ChevronRight, Download, Inbox, Search } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/components/ui/Button';

const TONES = {
  good: 'bg-good/12 text-good', warn: 'bg-warn/12 text-warn', bad: 'bg-bad/12 text-bad', idle: 'bg-line/70 text-ash',
};
const STATUS_TONE = {
  active: 'good', paid: 'good', approved: 'good', resolved: 'good', processed: 'good', sent: 'good', published: 'good',
  pending: 'warn', contacted: 'warn', partially_refunded: 'warn', created: 'idle',
  expired: 'bad', failed: 'bad', rejected: 'bad',
  cancelled: 'idle', refunded: 'idle', inactive: 'idle', skipped: 'idle', none: 'idle', hidden: 'idle',
};
export const humanize = (s = '') => (s === 'upi' ? 'UPI' : s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()));

export const Badge = ({ status, label }) => (
  <span className={clsx('inline-block px-2 py-0.5 text-sm font-medium whitespace-nowrap', TONES[STATUS_TONE[status] || 'idle'])}>{label || humanize(status)}</span>
);

export const PageHeader = ({ title, children }) => (
  <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
    <h1 className="display text-3xl">{title}</h1>
    <div className="flex flex-wrap gap-2.5">{children}</div>
  </div>
);
export const Panel = ({ title, action, children, className }) => (
  <section className={clsx('min-w-0 border border-line bg-coal p-5 sm:p-6', className)}>
    {title && <div className="mb-5 flex items-center justify-between gap-4"><h2 className="font-semibold">{title}</h2>{action}</div>}
    {children}
  </section>
);
export const EmptyState = ({ text = 'Nothing here yet.', children }) => (
  <div className="grid justify-items-center gap-3 px-6 py-14 text-center text-ash"><Inbox className="size-7" aria-hidden /><p>{text}</p>{children}</div>
);
export const ErrorState = ({ message, onRetry }) => (
  <div role="alert" className="grid justify-items-center gap-4 px-6 py-14 text-center"><p>{message}</p><Button variant="dark" onClick={onRetry}>Try again</Button></div>
);
export const Skeleton = ({ rows = 6 }) => (
  <div role="status" aria-label="Loading" className="grid gap-3 p-5">
    {Array.from({ length: rows }, (_, i) => <div key={i} className="h-9 animate-pulse bg-iron" />)}
  </div>
);

/** columns: [{ label, render(row), align?, hideOnMobile? }] */
export function DataTable({ columns, list, empty, rowKey = (r) => r._id }) {
  const { data, error, loading, reload, setPage } = list;
  if (error) return <Panel><ErrorState message={error} onRetry={reload} /></Panel>;
  if (!data) return <div className="border border-line bg-coal"><Skeleton /></div>;
  return (
    <div className="border border-line bg-coal">
      {data.items.length === 0 ? <EmptyState text={empty} /> : (
        <div className={clsx('overflow-x-auto transition-opacity', loading && 'opacity-60')} aria-busy={loading}>
          <table className="w-full text-left text-[0.95rem]">
            <thead className="border-b border-line text-sm text-ash">
              <tr>{columns.map((c, i) => <th key={c.label || i} scope="col" className={clsx('px-4 py-3 font-medium whitespace-nowrap', c.align === 'right' && 'text-right', c.hideOnMobile && 'hidden md:table-cell')}>{c.label || <span className="sr-only">Actions</span>}</th>)}</tr>
            </thead>
            <tbody>
              {data.items.map((row) => (
                <tr key={rowKey(row)} className="border-b border-line/60 transition-colors last:border-0 hover:bg-iron/50">
                  {columns.map((c, i) => <td key={c.label || i} className={clsx('px-4 py-3 align-middle', c.align === 'right' && 'text-right tabular-nums', c.hideOnMobile && 'hidden md:table-cell')}>{c.render(row)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data.total > 0 && (
        <div className="flex items-center justify-between gap-4 border-t border-line px-4 py-3 text-sm text-ash">
          <span className="tabular-nums">{data.total.toLocaleString('en-IN')} {data.total === 1 ? 'record' : 'records'}</span>
          <div className="flex items-center gap-2">
            <IconButton icon={ChevronLeft} label="Previous page" disabled={data.page <= 1} onClick={() => setPage(data.page - 1)} />
            <span className="tabular-nums">Page {data.page} of {data.pages}</span>
            <IconButton icon={ChevronRight} label="Next page" disabled={data.page >= data.pages} onClick={() => setPage(data.page + 1)} />
          </div>
        </div>
      )}
    </div>
  );
}

export const IconButton = ({ icon: Icon, label, danger, ...props }) => (
  <button type="button" aria-label={label} title={label} className={clsx('inline-grid size-9 place-items-center text-ash transition-colors hover:bg-iron disabled:pointer-events-none disabled:opacity-35', danger ? 'hover:text-bad' : 'hover:text-chalk')} {...props}>
    <Icon className="size-4" aria-hidden />
  </button>
);

export const Toolbar = ({ children }) => <div className="mb-4 flex flex-wrap items-end gap-3">{children}</div>;

export function SearchBox({ value, onChange, placeholder = 'Search' }) {
  return (
    <div className="relative min-w-52 flex-1">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ash" aria-hidden />
      <input type="search" aria-label={placeholder} placeholder={placeholder} value={value || ''} onChange={(e) => onChange(e.target.value)} className="input py-2.5! pl-10!" />
    </div>
  );
}

/** options: [[value, label]] */
export function Select({ label, value, onChange, options, all }) {
  return (
    <select aria-label={label} value={value || ''} onChange={(e) => onChange(e.target.value)} className="input w-auto! py-2.5!">
      {all && <option value="">{all}</option>}
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  );
}

export function DateInput({ label, value, onChange, type = 'date', max }) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-sm text-ash">{label}</label>
      <input id={id} type={type} max={max} value={value || ''} onChange={(e) => onChange(e.target.value)} className="input w-auto! py-2.5!" />
    </div>
  );
}

const linkButton = 'inline-flex min-h-11 items-center gap-2 bg-iron px-4 text-[0.95rem] font-semibold transition-colors hover:bg-line';
export const ExportButtons = ({ type, query = '' }) => ['csv', 'xlsx'].map((format) => (
  <a key={format} className={linkButton} href={`/api/admin/export/${type}?${query}${query ? '&' : ''}format=${format}`} download>
    <Download className="size-4" aria-hidden />{format === 'csv' ? 'CSV' : 'Excel'}
  </a>
));

export const Details = ({ rows }) => (
  <dl className="grid gap-x-8 sm:grid-cols-2">
    {rows.filter(Boolean).map(([label, value]) => (
      <div key={label} className="border-b border-line/60 py-2.5"><dt className="text-sm text-ash">{label}</dt><dd className="mt-0.5 break-words">{value || '-'}</dd></div>
    ))}
  </dl>
);
