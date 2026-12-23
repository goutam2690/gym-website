'use client';

import { Eye, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { api } from '@/lib/client-api';
import { formatDate, formatDateTime } from '@/lib/dates';
import { Badge, DataTable, DateInput, IconButton, PageHeader, SearchBox, Select, Toolbar, humanize } from '../Bits';
import { useFeedback } from '../Feedback';
import { FormModal } from '../FormModal';
import { useList } from '../hooks';

const STATUSES = ['pending', 'contacted', 'resolved'].map((s) => [s, humanize(s)]);

export function EnquiriesView() {
  const list = useList('/api/admin/enquiries');
  const { toast, confirm } = useFeedback();
  const [open, setOpen] = useState(null);

  const remove = async (row) => {
    if (!(await confirm({ title: 'Delete this enquiry?', text: `The message and notes from ${row.name} will be removed permanently.`, action: 'Delete enquiry', danger: true }))) return;
    try {
      await api(`/api/admin/enquiries/${row._id}`, { method: 'DELETE' });
      toast.success('Enquiry deleted');
      list.reload();
    } catch (error) {
      toast.error(error.message);
    }
  };

  return (
    <>
      <PageHeader title="Enquiries" />
      <Toolbar>
        <SearchBox value={list.filters.q} onChange={(v) => list.setFilter('q', v)} placeholder="Search by name, contact or message" />
        <Select label="Status" all="Any status" value={list.filters.status} onChange={(v) => list.setFilter('status', v)} options={STATUSES} />
        <DateInput label="From" value={list.filters.from} onChange={(v) => list.setFilter('from', v)} />
        <DateInput label="To" value={list.filters.to} onChange={(v) => list.setFilter('to', v)} />
      </Toolbar>
      <DataTable list={list} empty="No enquiries match." columns={[
        { label: 'From', render: (e) => <button type="button" className="text-left font-medium hover:text-ember" onClick={() => setOpen(e)}>{e.name}<span className="block text-sm font-normal text-ash">{e.phone}</span></button> },
        { label: 'Message', render: (e) => <p className="line-clamp-2 max-w-lg min-w-52 text-ash">{e.message}</p> },
        { label: 'Received', render: (e) => <span className="whitespace-nowrap">{formatDate(e.createdAt)}</span>, hideOnMobile: true },
        { label: 'Status', render: (e) => <Badge status={e.status} /> },
        { label: '', align: 'right', render: (e) => <div className="flex justify-end"><IconButton icon={Eye} label="Open enquiry" onClick={() => setOpen(e)} /><IconButton icon={Trash2} label="Delete enquiry" danger onClick={() => remove(e)} /></div> },
      ]} />
      {open && (
        <FormModal title={`Enquiry from ${open.name}`} path={`/api/admin/enquiries/${open._id}`} method="PATCH" initial={{ status: open.status, note: '' }} onClose={() => setOpen(null)} onSaved={list.reload}
          fields={[{ name: 'status', label: 'Status', type: 'select', options: STATUSES, wide: true }, { name: 'note', label: 'Add an internal note', type: 'textarea', rows: 3 }]}>
          <div className="mb-6">
            <p className="text-sm text-ash">{formatDateTime(open.createdAt)}</p>
            <p className="mt-2 leading-relaxed whitespace-pre-line">{open.message}</p>
            <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1">
              <a className="underline decoration-ember underline-offset-4" href={`tel:${open.phone}`}>{open.phone}</a>
              <a className="underline decoration-ember underline-offset-4" href={`mailto:${open.email}`}>{open.email}</a>
            </p>
            {open.notes?.length > 0 && <ul className="mt-5 grid gap-3">{open.notes.map((n, i) => <li key={i} className="border-l-2 border-line pl-4"><p className="whitespace-pre-line">{n.text}</p><p className="text-sm text-ash">{n.by}, {formatDateTime(n.at)}</p></li>)}</ul>}
          </div>
        </FormModal>
      )}
    </>
  );
}
