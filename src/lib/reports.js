import { Attendance, Customer, Enquiry, MembershipPurchase, Payment, Refund, SETTLED_STATUSES, Trainer } from '../models/index.js';
import { TIMEZONE, addDays, dayKey, endOfDay, isDayKey, startOfDay, startOfMonth } from './dates.js';
import { effectiveStatus, statusQuery } from './membership.js';
import { round2 } from './money.js';

const FORMATS = { day: '%Y-%m-%d', week: '%G-W%V', month: '%Y-%m', year: '%Y' };
export const GROUPS = Object.keys(FORMATS);

/** Bucket label for a local day; mirrors the $dateToString formats above. */
function bucket(day, group) {
  if (group === 'day') return day;
  if (group === 'month') return day.slice(0, 7);
  if (group === 'year') return day.slice(0, 4);
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); // ISO week belongs to the year of its Thursday
  const week = Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** Every bucket in the range, so quiet periods show as zero instead of vanishing. */
function allBuckets(from, to, group) {
  const seen = new Set();
  for (let d = startOfDay(from); d <= to; d = addDays(d, 1)) seen.add(bucket(dayKey(d), group));
  return [...seen];
}

const series = (Model, field, match, from, to, group, sum = 1) =>
  Model.aggregate([
    { $match: { ...match, [field]: { $gte: from, $lte: to } } },
    { $group: { _id: { $dateToString: { date: `$${field}`, format: FORMATS[group], timezone: TIMEZONE } }, value: { $sum: sum }, count: { $sum: 1 } } },
  ]);

const total = async (Model, match) =>
  round2((await Model.aggregate([{ $match: match }, { $group: { _id: null, v: { $sum: '$amount' } } }]))[0]?.v || 0);

const toMap = (rows) => new Map(rows.map((r) => [r._id, r]));

async function revenueSeries(from, to, group) {
  const [paid, refunded] = await Promise.all([
    series(Payment, 'paidAt', { status: { $in: SETTLED_STATUSES } }, from, to, group, '$amount'),
    series(Refund, 'processedAt', { status: 'processed' }, from, to, group, '$amount'),
  ]);
  const p = toMap(paid);
  const r = toMap(refunded);
  return allBuckets(from, to, group).map((period) => {
    const gross = round2(p.get(period)?.value || 0);
    const refunds = round2(r.get(period)?.value || 0);
    return { period, gross, refunds, net: round2(gross - refunds), payments: p.get(period)?.count || 0 };
  });
}

const planSales = (match) =>
  MembershipPurchase.aggregate([
    { $match: match },
    { $sort: { createdAt: -1 } },
    { $group: { _id: '$plan', name: { $first: '$planSnapshot.name' }, sales: { $sum: 1 }, revenue: { $sum: '$amount' } } },
    { $sort: { sales: -1, revenue: -1 } },
  ]);

async function attendanceSeries(from, to, group = 'day') {
  const rows = await Attendance.aggregate([
    { $match: { date: { $gte: dayKey(from), $lte: dayKey(to) } } },
    { $group: { _id: '$date', visits: { $sum: 1 } } },
  ]);
  const totals = new Map();
  for (const row of rows) totals.set(bucket(row._id, group), (totals.get(bucket(row._id, group)) || 0) + row.visits);
  return allBuckets(from, to, group).map((period) => ({ period, visits: totals.get(period) || 0 }));
}

const countSeries = async (Model, from, to, group) => {
  const map = toMap(await series(Model, 'createdAt', {}, from, to, group));
  return allBuckets(from, to, group).map((period) => ({ period, count: map.get(period)?.count || 0 }));
};

const statusCounts = async () => {
  const [active, pending, expired, cancelled] = await Promise.all(
    ['active', 'pending', 'expired', 'cancelled'].map((s) => MembershipPurchase.countDocuments(statusQuery(s)))
  );
  return { active, pending, expired, cancelled };
};

export function reportRange(params) {
  const group = GROUPS.includes(params.get('group')) ? params.get('group') : 'day';
  const to = endOfDay(isDayKey(params.get('to')) ? params.get('to') : dayKey());
  let from = isDayKey(params.get('from')) ? startOfDay(params.get('from')) : startOfDay(addDays(to, -29));
  if (from > to) from = startOfDay(to);
  const earliest = addDays(to, -365 * 10);
  return { from: from < earliest ? startOfDay(earliest) : from, to, group };
}

export async function buildReport({ from, to, group }) {
  const [revenue, plans, memberships, attendance, registrations, sales, refunds] = await Promise.all([
    revenueSeries(from, to, group),
    planSales({ createdAt: { $gte: from, $lte: to } }),
    statusCounts(),
    attendanceSeries(from, to, group),
    countSeries(Customer, from, to, group),
    countSeries(MembershipPurchase, from, to, group),
    Refund.find({ createdAt: { $gte: from, $lte: to } }).sort({ createdAt: -1 }).limit(200).populate('customer', 'name').lean(),
  ]);
  const add = (rows, key) => round2(rows.reduce((sum, r) => sum + r[key], 0));
  return {
    range: { from: dayKey(from), to: dayKey(to), group },
    totals: {
      gross: add(revenue, 'gross'), refunds: add(revenue, 'refunds'), net: add(revenue, 'net'),
      sales: add(sales, 'count'), registrations: add(registrations, 'count'), visits: add(attendance, 'visits'),
    },
    revenue, plans, memberships, attendance, registrations, sales, refunds,
  };
}

export async function buildDashboard({ withFinance }) {
  const now = new Date();
  const monthStart = startOfMonth(now);
  const yearAgo = startOfMonth(now, -11);
  const settled = { status: { $in: SETTLED_STATUSES } };
  const net = async (since) => {
    const [paid, refunded] = await Promise.all([
      total(Payment, { ...settled, ...(since && { paidAt: { $gte: since } }) }),
      total(Refund, { status: 'processed', ...(since && { processedAt: { $gte: since } }) }),
    ]);
    return round2(paid - refunded);
  };

  const [customers, memberships, today, trainers, enquiries, recent, attendance, plans, sales, finance] = await Promise.all([
    Customer.countDocuments(),
    statusCounts(),
    Attendance.countDocuments({ date: dayKey(now) }),
    Trainer.countDocuments({ isActive: true }),
    Enquiry.countDocuments({ status: 'pending' }),
    MembershipPurchase.find().sort({ createdAt: -1 }).limit(6).populate('customer', 'name').lean(),
    attendanceSeries(addDays(now, -29), now),
    planSales({}),
    countSeries(MembershipPurchase, yearAgo, now, 'month'),
    withFinance &&
      Promise.all([
        net(),
        net(monthStart),
        revenueSeries(yearAgo, now, 'month'),
        Payment.find({ status: { $ne: 'created' } }).sort({ createdAt: -1 }).limit(6).lean(),
      ]),
  ]);

  return {
    stats: { customers, ...memberships, today, trainers, enquiries, ...(finance && { totalRevenue: finance[0], monthRevenue: finance[1] }) },
    charts: {
      attendance, sales,
      plans: plans.slice(0, 6).map(({ name, sales: count }) => ({ name, sales: count })),
      ...(finance && { revenue: finance[2] }),
    },
    recentPurchases: recent.map((p) => ({ ...p, status: effectiveStatus(p), amount: withFinance ? p.amount : undefined })),
    recentPayments: finance ? finance[3] : null,
  };
}
