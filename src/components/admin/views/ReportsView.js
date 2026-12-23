'use client';

import clsx from 'clsx';
import { useState } from 'react';
import { addDays, dayKey, formatDate, startOfMonth } from '@/lib/dates';
import { formatINR } from '@/lib/money';
import { Badge, DateInput, EmptyState, ErrorState, ExportButtons, PageHeader, Panel, Select, Skeleton, Toolbar } from '../Bits';
import { RankChart, TrendChart, periodLabel } from '../Charts';
import { queryString, useApi } from '../hooks';

const PRESETS = [
  ['Last 30 days', () => ({ from: dayKey(addDays(new Date(), -29)), to: dayKey(), group: 'day' })],
  ['Last 12 weeks', () => ({ from: dayKey(addDays(new Date(), -83)), to: dayKey(), group: 'week' })],
  ['Last 12 months', () => ({ from: dayKey(startOfMonth(new Date(), -11)), to: dayKey(), group: 'month' })],
  ['Last 5 years', () => ({ from: `${Number(dayKey().slice(0, 4)) - 4}-01-01`, to: dayKey(), group: 'year' })],
];

export function ReportsView() {
  const [range, setRange] = useState(PRESETS[0][1]);
  const query = queryString(range);
  const { data, error, loading, reload } = useApi(`/api/admin/reports?${query}`);
  const set = (key) => (value) => setRange((r) => ({ ...r, [key]: value }));

  return (
    <>
      <PageHeader title="Reports"><ExportButtons type="revenue" query={query} /></PageHeader>
      <Toolbar>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map(([label, make]) => {
            const on = queryString(make()) === query;
            return <button key={label} type="button" aria-pressed={on} onClick={() => setRange(make())} className={clsx('min-h-11 border px-3.5 text-[0.95rem]', on ? 'border-ember bg-ember font-semibold text-ink' : 'border-line text-ash hover:text-chalk')}>{label}</button>;
          })}
        </div>
        <DateInput label="From" max={range.to} value={range.from} onChange={set('from')} />
        <DateInput label="To" max={dayKey()} value={range.to} onChange={set('to')} />
        <Select label="Group by" value={range.group} onChange={set('group')} options={[['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly'], ['year', 'Yearly']]} />
      </Toolbar>
      {error ? <Panel><ErrorState message={error} onRetry={reload} /></Panel> : !data ? <Skeleton rows={10} /> : <Report data={data} query={query} loading={loading} />}
    </>
  );
}

function Report({ data, query, loading }) {
  const { totals, memberships } = data;
  const figures = [
    ['Net revenue', formatINR(totals.net)], ['Collected', formatINR(totals.gross)], ['Refunded', formatINR(totals.refunds)],
    ['Memberships sold', totals.sales], ['New customers', totals.registrations], ['Visits', totals.visits],
  ];
  return (
    <div className={clsx('grid gap-6 transition-opacity', loading && 'opacity-60')} aria-busy={loading}>
      <dl className="grid grid-cols-2 gap-px border border-line bg-line md:grid-cols-3 xl:grid-cols-6">
        {figures.map(([label, value]) => <div key={label} className="bg-coal p-5"><dt className="text-sm text-ash">{label}</dt><dd className="display mt-2 text-xl tabular-nums">{value}</dd></div>)}
      </dl>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Net revenue" className="xl:col-span-2"><TrendChart data={data.revenue} dataKey="net" name="Revenue" money height={300} /></Panel>
        <Panel title="Memberships sold"><TrendChart data={data.sales} dataKey="count" name="memberships" /></Panel>
        <Panel title="Popular plans" action={<div className="flex gap-2"><ExportButtons type="plans" query={query} /></div>}><RankChart data={data.plans} dataKey="sales" name="memberships" /></Panel>
        <Panel title="Attendance"><TrendChart data={data.attendance} dataKey="visits" name="visits" kind="area" /></Panel>
        <Panel title="Customer registrations"><TrendChart data={data.registrations} dataKey="count" name="customers" /></Panel>
        <Panel title="All memberships today">
          <dl>{[['active', memberships.active], ['pending', memberships.pending], ['expired', memberships.expired], ['cancelled', memberships.cancelled]].map(([s, n]) => (
            <div key={s} className="flex items-center justify-between border-t border-line/60 py-3 first:border-0"><dt><Badge status={s} label={s === 'pending' ? 'Starting later' : undefined} /></dt><dd className="font-semibold tabular-nums">{n}</dd></div>
          ))}</dl>
        </Panel>
        <Panel title="Refunds in this period">
          {data.refunds.length === 0 && <EmptyState text="No refunds in this period." />}
          <ul className="max-h-72 overflow-y-auto">{data.refunds.map((r) => (
            <li key={r._id} className="flex items-center justify-between gap-4 border-t border-line/60 py-3 first:border-0"><div><p>{r.customer?.name || '-'}</p><p className="text-sm text-ash">{formatDate(r.createdAt)}, {r.reason}</p></div><div className="text-right"><p className="tabular-nums">{formatINR(r.amount)}</p><Badge status={r.status} /></div></li>
          ))}</ul>
        </Panel>
        <Panel title="Figures by period" className="xl:col-span-2">
          <div className="max-h-104 overflow-auto">
            <table className="w-full text-right tabular-nums">
              <thead className="sticky top-0 bg-coal text-sm text-ash"><tr>{['Period', 'Collected', 'Refunded', 'Net', 'Sold', 'New customers', 'Visits'].map((h, i) => <th key={h} scope="col" className={clsx('px-3 py-2 font-medium whitespace-nowrap', !i && 'text-left')}>{h}</th>)}</tr></thead>
              <tbody>{data.revenue.map((r, i) => (
                <tr key={r.period} className="border-t border-line/60"><th scope="row" className="px-3 py-2 text-left font-normal whitespace-nowrap">{periodLabel(r.period, true)}</th>
                  {[formatINR(r.gross), formatINR(r.refunds), formatINR(r.net), data.sales[i].count, data.registrations[i].count, data.attendance[i].visits].map((v, n) => <td key={n} className="px-3 py-2">{v}</td>)}</tr>
              ))}</tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}
