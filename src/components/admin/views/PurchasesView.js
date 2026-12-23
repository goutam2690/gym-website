'use client';

import { Eye, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/client-api';
import { formatDate, formatDateTime } from '@/lib/dates';
import { formatINR } from '@/lib/money';
import { can } from '@/lib/permissions';
import { planPrice } from '@/lib/pricing';
import { Badge, DataTable, DateInput, Details, ErrorState, ExportButtons, IconButton, PageHeader, SearchBox, Select, Skeleton, Toolbar, humanize } from '../Bits';
import { useFeedback } from '../Feedback';
import { FormModal } from '../FormModal';
import { useApi, useList } from '../hooks';
import { Modal } from '../Modal';
import { useAdmin } from '../Shell';

const METHODS = [['cash', 'Cash'], ['upi', 'UPI'], ['card', 'Card'], ['bank_transfer', 'Bank transfer'], ['complimentary', 'Complimentary']];

export function PurchasesView() {
  const admin = useAdmin();
  const list = useList('/api/admin/purchases');
  const { data: plans } = useApi('/api/admin/plans?limit=100');
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState(null);
  const planOptions = (plans?.items || []).map((p) => [p._id, p.name]);
  const finance = can(admin, 'finance.read');

  return (
    <>
      <PageHeader title="Memberships">
        {finance && <ExportButtons type="purchases" query={list.query} />}
        {can(admin, 'purchases.write') && <Button onClick={() => setAdding(true)} disabled={!plans?.items.length}><Plus className="size-4" aria-hidden />Add membership</Button>}
      </PageHeader>
      <Toolbar>
        <SearchBox value={list.filters.q} onChange={(v) => list.setFilter('q', v)} placeholder="Search by customer or transaction ID" />
        <Select label="Status" all="Any status" value={list.filters.status} onChange={(v) => list.setFilter('status', v)} options={[['active', 'Active'], ['pending', 'Pending start'], ['expired', 'Expired'], ['cancelled', 'Cancelled']]} />
        <Select label="Plan" all="All plans" value={list.filters.plan} onChange={(v) => list.setFilter('plan', v)} options={planOptions} />
        <DateInput label="From" value={list.filters.from} onChange={(v) => list.setFilter('from', v)} />
        <DateInput label="To" value={list.filters.to} onChange={(v) => list.setFilter('to', v)} />
      </Toolbar>
      <DataTable list={list} empty="No memberships match." columns={[
        { label: 'Customer', render: (p) => <><p className="font-medium">{p.customer?.name || 'Deleted customer'}</p><p className="text-sm text-ash">{p.customer?.phone}</p></> },
        { label: 'Plan', render: (p) => p.planSnapshot.name },
        { label: 'Starts', render: (p) => <span className="whitespace-nowrap">{formatDate(p.startDate)}</span>, hideOnMobile: true },
        { label: 'Expires', render: (p) => <span className="whitespace-nowrap">{formatDate(p.endDate)}</span> },
        ...(finance ? [{ label: 'Amount', align: 'right', render: (p) => formatINR(p.amount), hideOnMobile: true }] : []),
        { label: 'Status', render: (p) => <Badge status={p.status} /> },
        { label: '', align: 'right', render: (p) => <IconButton icon={Eye} label="View membership" onClick={() => setViewing(p._id)} /> },
      ]} />
      {adding && <AddMembership plans={plans.items} onClose={() => setAdding(false)} onSaved={list.reload} />}
      {viewing && <PurchaseDetails id={viewing} onClose={() => setViewing(null)} onChanged={list.reload} />}
    </>
  );
}

function AddMembership({ plans, onClose, onSaved }) {
  return (
    <FormModal
      title="Add membership" path="/api/admin/purchases" success="Membership added" submitLabel="Add membership" onClose={onClose} onSaved={onSaved}
      initial={{ customer: null, plan: plans[0]._id, startDate: '', amount: planPrice(plans[0]), method: 'cash', notes: '', notify: true }}
      prepare={(v) => ({ ...v, customer: v.customer?._id || '' })}
      fields={[
        { name: 'customer', label: 'Customer', type: 'customer' },
        { name: 'plan', label: 'Plan', type: 'select', options: plans.map((p) => [p._id, `${p.name} (${formatINR(planPrice(p))})`]) },
        { name: 'amount', label: 'Amount collected (₹)', type: 'number', hint: 'Including tax', showIf: (v) => v.method !== 'complimentary' },
        { name: 'method', label: 'Paid by', type: 'select', options: METHODS },
        { name: 'startDate', label: 'Start date', type: 'date', hint: 'Leave empty to follow the start-date rule' },
        { name: 'notes', label: 'Notes', type: 'textarea', rows: 2 },
        { name: 'notify', label: 'Send confirmation by email and WhatsApp', type: 'checkbox', wide: true },
      ]}
    />
  );
}

function PurchaseDetails({ id, onClose, onChanged }) {
  const admin = useAdmin();
  const { data: p, error, reload } = useApi(`/api/admin/purchases/${id}`);
  const { toast, confirm } = useFeedback();
  const [extending, setExtending] = useState(false);
  const [busy, setBusy] = useState('');

  const act = async (action, message) => {
    setBusy(action);
    try {
      const result = await api(`/api/admin/purchases/${id}`, { method: 'PATCH', body: { action } });
      if (action === 'resend') {
        const { email, whatsapp } = result.notifications || {};
        toast.success(`Email: ${email?.status || 'not sent'}. WhatsApp: ${whatsapp?.status || 'not sent'}.`);
      } else toast.success(message);
      reload();
      onChanged();
    } catch (e) {
      toast.error(e.message);
    }
    setBusy('');
  };
  const cancel = async () => {
    if (await confirm({ title: 'Cancel this membership?', text: 'Access ends now. No money is refunded; do that from Payments if it is due.', action: 'Cancel membership', danger: true })) act('cancel', 'Membership cancelled');
  };

  return (
    <Modal title="Membership details" onClose={onClose} size="lg">
      {error ? <ErrorState message={error} onRetry={reload} /> : !p ? <Skeleton /> : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-3"><h3 className="display text-2xl">{p.customer?.name || 'Deleted customer'}</h3><Badge status={p.status} /></div>
          <Details rows={[
            ['Plan', p.planSnapshot.name], ['Sold', `${formatDateTime(p.createdAt)} (${p.source === 'online' ? 'website' : 'front desk'})`], ['Starts', formatDate(p.startDate)], ['Expires', formatDate(p.endDate)],
            ['Phone', p.customer?.phone], ['Email', p.customer?.email],
            p.payment && ['Amount', formatINR(p.payment.amount)], p.payment && ['Payment', `${humanize(p.payment.status)}, ${humanize(p.payment.method)}`],
            p.payment && ['Invoice', p.payment.invoiceNumber], p.payment?.razorpayPaymentId && ['Transaction ID', p.payment.razorpayPaymentId],
            ['Email confirmation', deliveryText(p.notifications?.email)], ['WhatsApp confirmation', deliveryText(p.notifications?.whatsapp)],
            p.cancelReason && ['Cancellation reason', p.cancelReason], p.notes && ['Notes', p.notes],
          ]} />
          <h3 className="mt-8 mb-2 font-semibold">History</h3>
          <ul>{p.history.map((h, i) => <li key={i} className="flex flex-wrap justify-between gap-x-6 border-t border-line/60 py-2.5"><span>{h.detail || humanize(h.action)}</span><span className="text-sm text-ash">{h.by}, {formatDateTime(h.at)}</span></li>)}</ul>
          {can(admin, 'purchases.write') && (
            <div className="mt-7 flex flex-wrap gap-3">
              {p.status !== 'cancelled' && <Button onClick={() => setExtending(true)}>Extend</Button>}
              {['pending', 'cancelled'].includes(p.status) && <Button variant="dark" loading={busy === 'activate'} onClick={() => act('activate', 'Membership activated')}>{p.status === 'pending' ? 'Start today' : 'Reactivate'}</Button>}
              {p.payment && <Button variant="dark" loading={busy === 'resend'} onClick={() => act('resend')}>Resend confirmation</Button>}
              {p.status !== 'cancelled' && <Button variant="danger" loading={busy === 'cancel'} onClick={cancel}>Cancel membership</Button>}
            </div>
          )}
          {extending && (
            <FormModal title="Extend membership" path={`/api/admin/purchases/${id}`} method="PATCH" success="Membership extended" submitLabel="Extend"
              initial={{ action: 'extend', days: 30, reason: '' }} onClose={() => setExtending(false)} onSaved={() => { reload(); onChanged(); }}
              fields={[{ name: 'days', label: 'Days to add', type: 'number', hint: p.status === 'expired' ? 'Counted from today, because it has expired' : `Counted from ${formatDate(p.endDate)}` }, { name: 'reason', label: 'Reason (optional)' }]} />
          )}
        </>
      )}
    </Modal>
  );
}

const deliveryText = (d) => (!d || d.status === 'none' ? 'Not sent' : [humanize(d.status), d.status !== 'sent' && d.detail].filter(Boolean).join(': '));
