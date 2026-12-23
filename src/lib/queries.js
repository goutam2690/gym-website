// List queries shared by the admin tables and the exports, so a download always matches the screen.
import { Attendance, Customer, MembershipPurchase, Payment, PAYMENT_STATUSES, Refund } from '../models/index.js';
import { endOfDay, isDayKey, startOfDay } from './dates.js';
import { MEMBERSHIP_STATUSES, effectiveStatus, statusQuery } from './membership.js';

const isId = (v) => /^[a-f\d]{24}$/i.test(v || '');
export const searchRegex = (q) => new RegExp(String(q).trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

export function dateRange(params, field) {
  const range = {};
  if (isDayKey(params.get('from'))) range.$gte = startOfDay(params.get('from'));
  if (isDayKey(params.get('to'))) range.$lte = endOfDay(params.get('to'));
  return Object.keys(range).length ? { [field]: range } : {};
}

const customerIds = (q) =>
  Customer.find({ $or: [{ name: searchRegex(q) }, { phone: searchRegex(q) }, { email: searchRegex(q) }] })
    .limit(1000)
    .distinct('_id');

export async function customersQuery(params) {
  const and = [];
  const q = params.get('q')?.trim();
  if (q) and.push({ $or: [{ name: searchRegex(q) }, { phone: searchRegex(q) }, { email: searchRegex(q) }] });
  if (params.get('active') === 'true') and.push({ isActive: true });
  if (params.get('active') === 'false') and.push({ isActive: false });

  const membership = params.get('membership');
  if (membership === 'none') {
    and.push({ _id: { $nin: await MembershipPurchase.distinct('customer') } });
  } else if (MEMBERSHIP_STATUSES.includes(membership)) {
    const ids = await MembershipPurchase.distinct('customer', statusQuery(membership));
    and.push({ _id: { $in: ids } });
    // "Expired" and "cancelled" mean the person has nothing current.
    if (['expired', 'cancelled'].includes(membership)) {
      and.push({ _id: { $nin: await MembershipPurchase.distinct('customer', { status: 'active', endDate: { $gte: new Date() } }) } });
    }
  }
  return { Model: Customer, filter: and.length ? { $and: and } : {}, sort: { createdAt: -1 } };
}

/** Adds each customer's most relevant membership: current first, then queued, then latest past. */
export async function withMembership(customers) {
  const purchases = await MembershipPurchase.find({ customer: { $in: customers.map((c) => c._id) } }).sort({ endDate: -1 }).lean();
  const rank = { active: 0, pending: 1, expired: 2, cancelled: 3 };
  return customers.map((customer) => {
    const [best] = purchases
      .filter((p) => String(p.customer) === String(customer._id))
      .map((p) => ({ plan: p.planSnapshot.name, status: effectiveStatus(p), startDate: p.startDate, endDate: p.endDate }))
      .sort((a, b) => rank[a.status] - rank[b.status]);
    return { ...customer, membership: best || null };
  });
}

export async function purchasesQuery(params) {
  const and = [statusQuery(params.get('status')), dateRange(params, 'createdAt')];
  if (isId(params.get('plan'))) and.push({ plan: params.get('plan') });
  if (isId(params.get('customer'))) and.push({ customer: params.get('customer') });
  const q = params.get('q')?.trim();
  if (q) {
    const [customers, payments] = await Promise.all([
      customerIds(q),
      Payment.find({ $or: [{ razorpayPaymentId: searchRegex(q) }, { razorpayOrderId: searchRegex(q) }, { invoiceNumber: searchRegex(q) }] })
        .limit(1000)
        .distinct('_id'),
    ]);
    and.push({ $or: [{ customer: { $in: customers } }, { payment: { $in: payments } }] });
  }
  return {
    Model: MembershipPurchase,
    filter: { $and: and },
    sort: { createdAt: -1 },
    populate: [
      { path: 'customer', select: 'name phone email' },
      { path: 'payment', select: 'invoiceNumber razorpayPaymentId status method amount' },
    ],
  };
}

export async function paymentsQuery(params) {
  const and = [dateRange(params, 'createdAt')];
  if (PAYMENT_STATUSES.includes(params.get('status'))) and.push({ status: params.get('status') });
  if (['online', 'manual'].includes(params.get('source'))) and.push({ source: params.get('source') });
  if (isId(params.get('plan'))) and.push({ plan: params.get('plan') });
  if (isId(params.get('customer'))) and.push({ customer: params.get('customer') });
  const q = params.get('q')?.trim();
  if (q) {
    const fields = ['customerSnapshot.name', 'customerSnapshot.phone', 'customerSnapshot.email', 'razorpayPaymentId', 'razorpayOrderId', 'invoiceNumber'];
    and.push({ $or: fields.map((f) => ({ [f]: searchRegex(q) })) });
  }
  return { Model: Payment, filter: { $and: and }, sort: { createdAt: -1 } };
}

export async function refundsQuery(params) {
  const and = [dateRange(params, 'createdAt')];
  if (['pending', 'processed', 'failed'].includes(params.get('status'))) and.push({ status: params.get('status') });
  if (isId(params.get('payment'))) and.push({ payment: params.get('payment') });
  if (params.get('q')?.trim()) and.push({ customer: { $in: await customerIds(params.get('q')) } });
  return {
    Model: Refund,
    filter: { $and: and },
    sort: { createdAt: -1 },
    populate: [
      { path: 'customer', select: 'name phone' },
      { path: 'payment', select: 'invoiceNumber razorpayPaymentId amount source planSnapshot' },
    ],
  };
}

export async function attendanceQuery(params) {
  const filter = {};
  const date = params.get('date');
  const month = params.get('month');
  const from = params.get('from');
  const to = params.get('to');
  if (isDayKey(date)) filter.date = date;
  else if (/^\d{4}-\d{2}$/.test(month || '')) filter.date = { $gte: `${month}-01`, $lte: `${month}-31` };
  else if (isDayKey(from) || isDayKey(to)) {
    filter.date = { ...(isDayKey(from) && { $gte: from }), ...(isDayKey(to) && { $lte: to }) };
  }
  if (isId(params.get('customer'))) filter.customer = params.get('customer');
  else if (params.get('q')?.trim()) filter.customer = { $in: await customerIds(params.get('q')) };
  return {
    Model: Attendance,
    filter,
    sort: { date: -1, checkIn: -1 },
    populate: [{ path: 'customer', select: 'name phone' }, { path: 'markedBy', select: 'name' }],
  };
}

export const EXPORT_LIMIT = 20_000;

export async function runList({ Model, filter, sort, populate = [] }, params) {
  const limit = Math.min(Math.max(Number.parseInt(params.get('limit'), 10) || 12, 1), 100);
  const page = Math.max(Number.parseInt(params.get('page'), 10) || 1, 1);
  const [items, total] = await Promise.all([
    Model.find(filter).sort({ ...sort, _id: -1 }).skip((page - 1) * limit).limit(limit).populate(populate).lean(),
    Model.countDocuments(filter),
  ]);
  return { items, total, page, pages: Math.max(Math.ceil(total / limit), 1), limit };
}

