'use client';

import Link from 'next/link';
import { formatDate, formatDateTime } from '@/lib/dates';
import { formatINR } from '@/lib/money';
import { Badge, EmptyState, ErrorState, PageHeader, Panel, Skeleton } from '../Bits';
import { RankChart, TrendChart } from '../Charts';
import { useApi } from '../hooks';

const Stat = ({ label, value, href, large }) => {
  const body = (
    <>
      <p className="text-sm text-ash">{label}</p>
      <p className={`display mt-2 tabular-nums ${large ? 'text-3xl sm:text-4xl' : 'text-2xl'}`}>{value}</p>
    </>
  );
  return href ? <Link href={href} className="block bg-coal p-5 transition-colors hover:bg-iron">{body}</Link> : <div className="bg-coal p-5">{body}</div>;
};
const seeAll = (href) => <Link href={href} className="text-sm underline decoration-ember underline-offset-4 hover:text-ember">See all</Link>;

export function DashboardView() {
  const { data, error, reload } = useApi('/api/admin/dashboard');
  if (error) return <Panel><ErrorState message={error} onRetry={reload} /></Panel>;
  if (!data) return <><PageHeader title="Dashboard" /><Skeleton rows={8} /></>;
  const { stats, charts, recentPurchases, recentPayments } = data;

  return (
    <>
      <PageHeader title="Dashboard" />
      {stats.totalRevenue !== undefined && (
        <div className="mb-px grid gap-px border border-line bg-line sm:grid-cols-2">
          <Stat large label="Revenue this month, after refunds" value={formatINR(stats.monthRevenue)} href="/admin/reports" />
          <Stat large label="Total revenue, after refunds" value={formatINR(stats.totalRevenue)} href="/admin/reports" />
        </div>
      )}
      <div className="grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-3 xl:grid-cols-6">
        <Stat label="Customers" value={stats.customers} href="/admin/customers" />
        <Stat label="Active memberships" value={stats.active} href="/admin/purchases" />
        <Stat label="Expired memberships" value={stats.expired} href="/admin/purchases" />
        <Stat label="Attendance today" value={stats.today} href="/admin/attendance" />
        <Stat label="Trainers" value={stats.trainers} />
        <Stat label="Pending enquiries" value={stats.enquiries} href="/admin/enquiries" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {charts.revenue && <Panel title="Monthly revenue, last 12 months"><TrendChart data={charts.revenue} dataKey="net" name="Revenue" money /></Panel>}
        <Panel title="Memberships sold, last 12 months"><TrendChart data={charts.sales} dataKey="count" name="memberships" /></Panel>
        <Panel title="Attendance, last 30 days"><TrendChart data={charts.attendance} dataKey="visits" name="visits" kind="area" /></Panel>
        <Panel title="Popular plans"><RankChart data={charts.plans} dataKey="sales" name="memberships" /></Panel>

        <Panel title="Recent memberships" action={seeAll('/admin/purchases')} className={recentPayments ? '' : 'xl:col-span-2'}>
          {recentPurchases.length === 0 && <EmptyState text="Memberships appear here as soon as they are sold." />}
          <ul>
            {recentPurchases.map((p) => (
              <li key={p._id} className="flex items-center justify-between gap-4 border-t border-line/60 py-3 first:border-0">
                <div className="min-w-0"><p className="truncate font-medium">{p.customer?.name || 'Deleted customer'}</p><p className="text-sm text-ash">{p.planSnapshot.name}, until {formatDate(p.endDate)}</p></div>
                <Badge status={p.status} />
              </li>
            ))}
          </ul>
        </Panel>
        {recentPayments && (
          <Panel title="Recent transactions" action={seeAll('/admin/payments')}>
            {recentPayments.length === 0 && <EmptyState text="Payments appear here once customers check out." />}
            <ul>
              {recentPayments.map((p) => (
                <li key={p._id} className="flex items-center justify-between gap-4 border-t border-line/60 py-3 first:border-0">
                  <div className="min-w-0"><p className="truncate font-medium">{p.customerSnapshot?.name}</p><p className="text-sm text-ash">{formatDateTime(p.paidAt || p.createdAt)}</p></div>
                  <div className="text-right"><p className="font-medium tabular-nums">{formatINR(p.amount)}</p><Badge status={p.status} /></div>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </>
  );
}
