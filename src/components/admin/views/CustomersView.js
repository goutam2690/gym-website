'use client';

import { Eye } from 'lucide-react';
import { useState } from 'react';
import { formatDate, formatDateTime } from '@/lib/dates';
import { formatINR } from '@/lib/money';
import { can } from '@/lib/permissions';
import { Badge, Details, EmptyState, ErrorState, ExportButtons, IconButton, Skeleton, humanize } from '../Bits';
import { useApi } from '../hooks';
import { Modal } from '../Modal';
import { ResourcePage } from '../ResourcePage';
import { useAdmin } from '../Shell';

const Section = ({ title, rows, empty, render }) => (
  <section className="mt-8">
    <h3 className="mb-2 font-semibold">{title}</h3>
    {rows.length ? <ul>{rows.map((r) => <li key={r._id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-line/60 py-3">{render(r)}</li>)}</ul> : <p className="text-ash">{empty}</p>}
  </section>
);

function CustomerDetails({ id, name, onClose }) {
  const { data, error, reload } = useApi(`/api/admin/customers/${id}/details`);
  return (
    <Modal title={name} onClose={onClose} size="lg">
      {error ? <ErrorState message={error} onRetry={reload} /> : !data ? <Skeleton /> : (
        <>
          <Details rows={[
            ['Phone', data.customer.phone], ['Email', data.customer.email], ['Age', data.customer.age], ['Gender', humanize(data.customer.gender)],
            ['Joined', formatDate(data.customer.createdAt)], ['Total visits', String(data.visits)], data.customer.notes && ['Notes', data.customer.notes],
          ]} />
          <Section title="Memberships" rows={data.purchases} empty="No memberships yet." render={(p) => (
            <><div><p className="font-medium">{p.planSnapshot.name}</p><p className="text-sm text-ash">{formatDate(p.startDate)} to {formatDate(p.endDate)}</p></div><Badge status={p.status} /></>
          )} />
          {data.payments && <Section title="Payments" rows={data.payments} empty="No payments yet." render={(p) => (
            <><div><p className="font-medium tabular-nums">{formatINR(p.amount)}</p><p className="text-sm break-all text-ash">{[p.invoiceNumber, p.razorpayPaymentId, formatDateTime(p.paidAt || p.createdAt)].filter(Boolean).join(', ')}</p></div><Badge status={p.status} /></>
          )} />}
          <Section title="Recent attendance" rows={data.attendance} empty="No visits recorded." render={(a) => (
            <><span>{formatDate(a.date)}</span><span className="text-ash tabular-nums">{a.checkIn}{a.checkOut && ` to ${a.checkOut}`}</span></>
          )} />
        </>
      )}
    </Modal>
  );
}

export function CustomersView() {
  const admin = useAdmin();
  const [viewing, setViewing] = useState(null);
  return (
    <>
      <ResourcePage
        title="Customers" noun="customer" resource="customers" search="Search by name, phone or email"
        empty="No customers match. Online buyers are added automatically." canDelete={can(admin, 'customers.delete')}
        header={(list) => <ExportButtons type="customers" query={list.query} />}
        filters={[
          { name: 'membership', label: 'Membership', all: 'Any membership', options: [['active', 'Active'], ['pending', 'Starting later'], ['expired', 'Expired'], ['cancelled', 'Cancelled'], ['none', 'No membership']] },
          { name: 'active', label: 'Record', all: 'All records', options: [['true', 'Active records'], ['false', 'Deactivated']] },
        ]}
        defaults={{ name: '', email: '', phone: '', age: '', gender: '', notes: '', isActive: true }}
        toForm={(c) => ({ ...c, age: c.age ?? '' })}
        columns={[
          { label: 'Customer', render: (c) => <button type="button" className="text-left font-medium hover:text-ember" onClick={() => setViewing(c)}>{c.name}{!c.isActive && <span className="ml-2 text-sm text-ash">Deactivated</span>}</button> },
          { label: 'Phone', render: (c) => <span className="whitespace-nowrap tabular-nums">{c.phone}</span> },
          { label: 'Email', render: (c) => c.email || '-', hideOnMobile: true },
          { label: 'Membership', render: (c) => (c.membership ? <div className="flex flex-wrap items-center gap-2"><Badge status={c.membership.status} /><span className="text-sm text-ash">{c.membership.plan}</span></div> : <span className="text-ash">None</span>) },
          { label: 'Valid until', render: (c) => (c.membership ? formatDate(c.membership.endDate) : '-'), hideOnMobile: true },
        ]}
        actions={(c) => <IconButton icon={Eye} label="View customer" onClick={() => setViewing(c)} />}
        fields={[
          { name: 'name', label: 'Full name', wide: true }, { name: 'phone', label: 'Mobile number', type: 'tel' }, { name: 'email', label: 'Email (optional)', type: 'email' },
          { name: 'age', label: 'Age (optional)', type: 'number' }, { name: 'gender', label: 'Gender (optional)', type: 'select', options: [['', 'Not given'], ['female', 'Female'], ['male', 'Male'], ['other', 'Other']] },
          { name: 'notes', label: 'Internal notes', type: 'textarea' }, { name: 'isActive', label: 'Record is active', type: 'checkbox' },
        ]}
      />
      {viewing && <CustomerDetails id={viewing._id} name={viewing.name} onClose={() => setViewing(null)} />}
    </>
  );
}
