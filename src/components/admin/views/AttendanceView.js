'use client';

import clsx from 'clsx';
import { LogOut, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/client-api';
import { dayKey, formatDate, monthKey, timeKey } from '@/lib/dates';
import { DataTable, DateInput, EmptyState, ErrorState, ExportButtons, IconButton, PageHeader, Panel, SearchBox, Skeleton, Toolbar } from '../Bits';
import { TrendChart } from '../Charts';
import { useFeedback } from '../Feedback';
import { CustomerPicker } from '../FormFields';
import { FormModal } from '../FormModal';
import { queryString, useApi, useList } from '../hooks';

const TABS = [['day', 'Daily'], ['month', 'Monthly'], ['history', 'History']];

export function AttendanceView() {
  const [tab, setTab] = useState('day');
  const [form, setForm] = useState(null);
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);

  return (
    <>
      <PageHeader title="Attendance">
        <Button onClick={() => setForm({ customer: null, date: dayKey(), checkIn: timeKey(), checkOut: '', notes: '' })}><Plus className="size-4" aria-hidden />Mark attendance</Button>
      </PageHeader>
      <div className="mb-5 flex gap-6 border-b border-line" role="tablist">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={clsx('-mb-px border-b-2 pb-3 font-semibold', tab === key ? 'border-ember' : 'border-transparent text-ash hover:text-chalk')}>{label}</button>
        ))}
      </div>
      {tab === 'month' ? <Monthly key={version} /> : <Entries key={`${tab}-${version}`} daily={tab === 'day'} onEdit={setForm} />}
      {form && (
        <FormModal
          title={form._id ? 'Edit attendance' : 'Mark attendance'} submitLabel={form._id ? 'Save' : 'Mark attendance'} success={form._id ? 'Attendance updated' : 'Attendance marked'}
          path={`/api/admin/attendance${form._id ? `/${form._id}` : ''}`} method={form._id ? 'PATCH' : 'POST'} initial={form} onClose={() => setForm(null)} onSaved={refresh}
          prepare={({ customer, date, checkIn, checkOut, notes }) => ({ ...(!form._id && { customer: customer?._id || '' }), date, checkIn, checkOut, notes })}
          fields={[
            ...(form._id ? [] : [{ name: 'customer', label: 'Customer', type: 'customer' }]),
            { name: 'date', label: 'Date', type: 'date', wide: true }, { name: 'checkIn', label: 'Check-in', type: 'time' }, { name: 'checkOut', label: 'Check-out (optional)', type: 'time' },
            { name: 'notes', label: 'Notes', type: 'textarea', rows: 2 },
          ]}
        >
          {form._id && <p className="mb-5 font-semibold">{form.customer?.name}</p>}
        </FormModal>
      )}
    </>
  );
}

function Entries({ daily, onEdit }) {
  const list = useList('/api/admin/attendance', daily ? { date: dayKey() } : {});
  const { toast, confirm } = useFeedback();

  const run = async (work, message) => {
    try {
      await work();
      toast.success(message);
      list.reload();
    } catch (error) {
      toast.error(error.message);
    }
  };
  const remove = async (row) => {
    if (await confirm({ title: 'Delete this entry?', text: `The visit on ${formatDate(row.date)} will be removed from the records.`, action: 'Delete entry', danger: true }))
      run(() => api(`/api/admin/attendance/${row._id}`, { method: 'DELETE' }), 'Entry deleted');
  };

  return (
    <>
      <Toolbar>
        <SearchBox value={list.filters.q} onChange={(v) => list.setFilter('q', v)} placeholder="Search by customer" />
        {daily ? <DateInput label="Date" max={dayKey()} value={list.filters.date} onChange={(v) => list.setFilter('date', v || dayKey())} /> : (
          <><DateInput label="From" value={list.filters.from} onChange={(v) => list.setFilter('from', v)} /><DateInput label="To" value={list.filters.to} onChange={(v) => list.setFilter('to', v)} /></>
        )}
        <ExportButtons type="attendance" query={list.query} />
      </Toolbar>
      <DataTable list={list} empty={daily ? 'Nobody has been marked present on this day.' : 'No visits match.'} columns={[
        { label: 'Customer', render: (a) => <><p className="font-medium">{a.customer?.name || 'Deleted customer'}</p><p className="text-sm text-ash">{a.customer?.phone}</p></> },
        ...(daily ? [] : [{ label: 'Date', render: (a) => <span className="whitespace-nowrap">{formatDate(a.date)}</span> }]),
        { label: 'Check-in', render: (a) => <span className="tabular-nums">{a.checkIn}</span> },
        { label: 'Check-out', render: (a) => <span className="tabular-nums">{a.checkOut || '-'}</span> },
        { label: 'Marked by', render: (a) => a.markedBy?.name || '-', hideOnMobile: true },
        { label: '', align: 'right', render: (a) => (
          <div className="flex justify-end">
            {!a.checkOut && a.date === dayKey() && <IconButton icon={LogOut} label="Check out now" onClick={() => run(() => api(`/api/admin/attendance/${a._id}`, { method: 'PATCH', body: { checkOut: timeKey() } }), 'Checked out')} />}
            <IconButton icon={Pencil} label="Edit entry" onClick={() => onEdit(a)} />
            <IconButton icon={Trash2} label="Delete entry" danger onClick={() => remove(a)} />
          </div>
        ) },
      ]} />
    </>
  );
}

function Monthly() {
  const [month, setMonth] = useState(monthKey());
  const [customer, setCustomer] = useState(null);
  const query = queryString({ month, customer: customer?._id });
  const { data, error, reload } = useApi(`/api/admin/attendance/summary?${query}`);
  const [y, m] = month.split('-').map(Number);
  const counts = new Map(data?.byDay.map((d) => [d._id, d.visits]));
  const days = Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => {
    const period = `${month}-${String(i + 1).padStart(2, '0')}`;
    return { period, visits: counts.get(period) || 0 };
  });

  return (
    <>
      <Toolbar>
        <DateInput label="Month" type="month" max={monthKey()} value={month} onChange={(v) => setMonth(v || monthKey())} />
        <div className="min-w-60 flex-1"><CustomerPicker inputProps={{ 'aria-label': 'Filter by customer' }} value={customer} onChange={setCustomer} /></div>
        <ExportButtons type="attendance" query={query} />
      </Toolbar>
      {error ? <Panel><ErrorState message={error} onRetry={reload} /></Panel> : !data ? <Skeleton /> : (
        <div className="grid gap-6 xl:grid-cols-2">
          <Panel title="Visits per day"><TrendChart data={days} dataKey="visits" name="visits" /></Panel>
          <Panel title="Visits per customer">
            {data.byCustomer.length === 0 && <EmptyState text="No visits this month." />}
            <ul className="max-h-104 overflow-y-auto">
              {data.byCustomer.map((c) => (
                <li key={c._id} className="flex justify-between gap-4 border-t border-line/60 py-2.5 first:border-0"><span>{c.name || 'Deleted customer'}</span><span className="tabular-nums">{c.visits} {c.visits === 1 ? 'visit' : 'visits'}</span></li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
    </>
  );
}
