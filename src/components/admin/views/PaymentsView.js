'use client';

import clsx from 'clsx';
import { Download, Eye, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/client-api';
import { formatDate, formatDateTime } from '@/lib/dates';
import { formatINR, round2 } from '@/lib/money';
import { can } from '@/lib/permissions';
import { Badge, DataTable, DateInput, Details, ErrorState, ExportButtons, IconButton, PageHeader, SearchBox, Select, Skeleton, Toolbar, humanize } from '../Bits';
import { useFeedback } from '../Feedback';
import { FormModal } from '../FormModal';
import { useApi, useList } from '../hooks';
import { Modal } from '../Modal';
import { useAdmin } from '../Shell';

export function PaymentsView() {
  const [tab, setTab] = useState('payments');
  return (
    <>
      <div className="mb-6 flex gap-6 border-b border-line" role="tablist">
        {[['payments', 'Transactions'], ['refunds', 'Refunds']].map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={clsx('-mb-px border-b-2 pb-3 font-semibold', tab === key ? 'border-ember' : 'border-transparent text-ash hover:text-chalk')}>{label}</button>
        ))}
      </div>
      {tab === 'payments' ? <Transactions /> : <Refunds />}
    </>
  );
}

const Dates = ({ list }) => (
  <>
    <DateInput label="From" value={list.filters.from} onChange={(v) => list.setFilter('from', v)} />
    <DateInput label="To" value={list.filters.to} onChange={(v) => list.setFilter('to', v)} />
  </>
);

function Transactions() {
  const list = useList('/api/admin/payments');
  const [viewing, setViewing] = useState(null);
  return (
    <>
      <PageHeader title="Transactions"><ExportButtons type="transactions" query={list.query} /></PageHeader>
      <Toolbar>
        <SearchBox value={list.filters.q} onChange={(v) => list.setFilter('q', v)} placeholder="Search by customer, invoice or Razorpay ID" />
        <Select label="Status" all="Any status" value={list.filters.status} onChange={(v) => list.setFilter('status', v)} options={['paid', 'pending', 'created', 'failed', 'cancelled', 'partially_refunded', 'refunded'].map((s) => [s, s === 'created' ? 'Not completed' : humanize(s)])} />
        <Select label="Source" all="Website and desk" value={list.filters.source} onChange={(v) => list.setFilter('source', v)} options={[['online', 'Website'], ['manual', 'Front desk']]} />
        <Dates list={list} />
      </Toolbar>
      <DataTable list={list} empty="No transactions match." columns={[
        { label: 'Date', render: (p) => <span className="whitespace-nowrap">{formatDateTime(p.paidAt || p.createdAt)}</span> },
        { label: 'Customer', render: (p) => <span className="font-medium">{p.customerSnapshot?.name}</span> },
        { label: 'Plan', render: (p) => p.planSnapshot?.name, hideOnMobile: true },
        { label: 'Transaction ID', render: (p) => <span className="text-sm text-ash">{p.razorpayPaymentId || p.invoiceNumber || '-'}</span>, hideOnMobile: true },
        { label: 'Method', render: (p) => humanize(p.method) || '-', hideOnMobile: true },
        { label: 'Amount', align: 'right', render: (p) => formatINR(p.amount) },
        { label: 'Status', render: (p) => <Badge status={p.status} label={p.status === 'created' ? 'Not completed' : undefined} /> },
        { label: '', align: 'right', render: (p) => <IconButton icon={Eye} label="View transaction" onClick={() => setViewing(p._id)} /> },
      ]} />
      {viewing && <PaymentDetails id={viewing} onClose={() => setViewing(null)} onChanged={list.reload} />}
    </>
  );
}

function useSync(onDone) {
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(null);
  const sync = async (path, id) => {
    setBusy(id);
    try {
      const { status } = await api(path, { method: 'POST' });
      toast.success(`Razorpay says: ${status === 'created' ? 'not completed' : humanize(status).toLowerCase()}`);
      onDone();
    } catch (error) {
      toast.error(error.message);
    }
    setBusy(null);
  };
  return [sync, busy];
}

function PaymentDetails({ id, onClose, onChanged }) {
  const admin = useAdmin();
  const { data: p, error, reload } = useApi(`/api/admin/payments/${id}`);
  const refresh = () => { reload(); onChanged(); };
  const [sync, syncing] = useSync(refresh);
  const [refunding, setRefunding] = useState(false);
  const left = p ? round2(p.amount - p.refundedAmount) : 0;
  const refundable = p && ['paid', 'partially_refunded'].includes(p.status) && left >= 1 && can(admin, 'finance.refund');

  return (
    <Modal title="Transaction details" onClose={onClose} size="lg">
      {error ? <ErrorState message={error} onRetry={reload} /> : !p ? <Skeleton /> : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-3"><h3 className="display text-3xl tabular-nums">{formatINR(p.amount)}</h3><Badge status={p.status} label={p.status === 'created' ? 'Not completed' : undefined} /></div>
          <Details rows={[
            ['Customer', p.customerSnapshot.name], ['Plan', p.planSnapshot.name], ['Phone', p.customerSnapshot.phone], ['Email', p.customerSnapshot.email],
            ['Date', formatDateTime(p.paidAt || p.createdAt)], ['Method', humanize(p.method)], ['Invoice', p.invoiceNumber],
            ['Plan price', formatINR(p.pricing.planPrice)], p.pricing.couponCode && ['Coupon', `${p.pricing.couponCode} (- ${formatINR(p.pricing.couponDiscount)})`],
            p.pricing.taxRate > 0 && [`${p.pricing.taxLabel} ${p.pricing.taxRate}%`, formatINR(p.pricing.taxAmount)],
            p.razorpayPaymentId && ['Razorpay payment ID', p.razorpayPaymentId], p.razorpayOrderId && ['Razorpay order ID', p.razorpayOrderId],
            p.refundedAmount > 0 && ['Refunded or being refunded', formatINR(p.refundedAmount)], p.failureReason && ['Reason', p.failureReason],
          ]} />
          {p.refunds.length > 0 && (
            <>
              <h3 className="mt-8 mb-2 font-semibold">Refunds</h3>
              <ul>{p.refunds.map((r) => (
                <li key={r._id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line/60 py-3">
                  <div><p className="font-medium tabular-nums">{formatINR(r.amount)}</p><p className="text-sm text-ash">{r.reason}. {r.initiatedByName}, {formatDate(r.createdAt)}</p></div>
                  <Badge status={r.status} />
                </li>
              ))}</ul>
            </>
          )}
          <div className="mt-7 flex flex-wrap gap-3">
            {p.purchase && <a href={`/api/admin/payments/${id}/invoice`} download className="inline-flex min-h-11 items-center gap-2 bg-iron px-5 font-semibold hover:bg-line"><Download className="size-4" aria-hidden />Invoice</a>}
            {p.source === 'online' && !p.purchase && can(admin, 'finance.refund') && <Button variant="dark" loading={syncing === id} onClick={() => sync(`/api/admin/payments/${id}/sync`, id)}>Check with Razorpay</Button>}
            {refundable && <Button variant="danger" onClick={() => setRefunding(true)}>Refund</Button>}
          </div>
          {refunding && (
            <FormModal title="Refund payment" path={`/api/admin/payments/${id}/refund`} submitLabel="Send refund" initial={{ amount: left, reason: '' }} onClose={() => setRefunding(false)} onSaved={refresh}
              success={(r) => (r.status === 'processed' ? 'Refund completed' : 'Refund sent. Razorpay is processing it.')}
              fields={[{ name: 'amount', label: 'Amount (₹)', type: 'number', hint: `Up to ${formatINR(left)}` }, { name: 'reason', label: 'Reason' }]}>
              <p className="mb-5 text-ash">{p.source === 'manual' ? 'This was paid at the desk. Hand the money back yourself; this records it.' : `The money goes back to ${p.customerSnapshot.name}'s original payment method through Razorpay. This cannot be undone.`}</p>
            </FormModal>
          )}
        </>
      )}
    </Modal>
  );
}

function Refunds() {
  const admin = useAdmin();
  const list = useList('/api/admin/refunds');
  const [sync, syncing] = useSync(list.reload);
  return (
    <>
      <PageHeader title="Refunds"><ExportButtons type="refunds" query={list.query} /></PageHeader>
      <Toolbar>
        <SearchBox value={list.filters.q} onChange={(v) => list.setFilter('q', v)} placeholder="Search by customer" />
        <Select label="Status" all="Any status" value={list.filters.status} onChange={(v) => list.setFilter('status', v)} options={['pending', 'processed', 'failed'].map((s) => [s, humanize(s)])} />
        <Dates list={list} />
      </Toolbar>
      <DataTable list={list} empty="No refunds. Start one from a transaction." columns={[
        { label: 'Date', render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.createdAt)}</span> },
        { label: 'Customer', render: (r) => <span className="font-medium">{r.customer?.name || '-'}</span> },
        { label: 'Invoice', render: (r) => r.payment?.invoiceNumber || '-', hideOnMobile: true },
        { label: 'Reason', render: (r) => <span className="text-ash">{r.reason}</span>, hideOnMobile: true },
        { label: 'Amount', align: 'right', render: (r) => formatINR(r.amount) },
        { label: 'Status', render: (r) => <Badge status={r.status} /> },
        { label: '', align: 'right', render: (r) => r.status === 'pending' && can(admin, 'finance.refund') && <IconButton icon={RefreshCw} label="Check status with Razorpay" disabled={syncing === r._id} onClick={() => sync(`/api/admin/refunds/${r._id}/sync`, r._id)} /> },
      ]} />
    </>
  );
}
