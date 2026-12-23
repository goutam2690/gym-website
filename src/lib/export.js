import writeExcelFile from 'write-excel-file/node';
import { formatDate, formatDateTime } from './dates.js';
import { effectiveStatus } from './membership.js';
import { EXPORT_LIMIT, attendanceQuery, customersQuery, paymentsQuery, purchasesQuery, refundsQuery, withMembership } from './queries.js';
import { buildReport, reportRange } from './reports.js';

const fetchAll = ({ Model, filter, sort, populate = [] }) =>
  Model.find(filter).sort(sort).limit(EXPORT_LIMIT).populate(populate).lean();

/** permission + columns [header, getter] + rows(params) for every downloadable list. */
export const EXPORTS = {
  customers: {
    permission: 'customers.read',
    columns: [
      ['Name', (c) => c.name], ['Phone', (c) => c.phone], ['Email', (c) => c.email], ['Age', (c) => c.age], ['Gender', (c) => c.gender],
      ['Record', (c) => (c.isActive ? 'Active' : 'Deactivated')], ['Membership', (c) => c.membership?.plan], ['Membership status', (c) => c.membership?.status || 'none'],
      ['Valid until', (c) => c.membership && formatDate(c.membership.endDate)], ['Joined', (c) => formatDate(c.createdAt)],
    ],
    rows: async (params) => withMembership(await fetchAll(await customersQuery(params))),
  },
  purchases: {
    permission: 'finance.read',
    columns: [
      ['Customer', (p) => p.customer?.name], ['Phone', (p) => p.customer?.phone], ['Plan', (p) => p.planSnapshot.name], ['Status', (p) => effectiveStatus(p)],
      ['Start', (p) => formatDate(p.startDate)], ['Expiry', (p) => formatDate(p.endDate)], ['Amount (INR)', (p) => p.amount],
      ['Invoice', (p) => p.payment?.invoiceNumber], ['Transaction ID', (p) => p.payment?.razorpayPaymentId], ['Source', (p) => p.source], ['Purchased', (p) => formatDateTime(p.createdAt)],
    ],
    rows: async (params) => fetchAll(await purchasesQuery(params)),
  },
  transactions: {
    permission: 'finance.read',
    columns: [
      ['Date', (p) => formatDateTime(p.paidAt || p.createdAt)], ['Invoice', (p) => p.invoiceNumber], ['Customer', (p) => p.customerSnapshot?.name],
      ['Phone', (p) => p.customerSnapshot?.phone], ['Email', (p) => p.customerSnapshot?.email], ['Plan', (p) => p.planSnapshot?.name],
      ['Taxable (INR)', (p) => p.pricing?.taxableAmount], ['Tax (INR)', (p) => p.pricing?.taxAmount], ['Amount (INR)', (p) => p.amount], ['Refunded (INR)', (p) => p.refundedAmount],
      ['Status', (p) => p.status], ['Method', (p) => p.method], ['Razorpay payment ID', (p) => p.razorpayPaymentId], ['Razorpay order ID', (p) => p.razorpayOrderId],
    ],
    rows: async (params) => fetchAll(await paymentsQuery(params)),
  },
  refunds: {
    permission: 'finance.read',
    columns: [
      ['Date', (r) => formatDateTime(r.createdAt)], ['Customer', (r) => r.customer?.name], ['Invoice', (r) => r.payment?.invoiceNumber], ['Amount (INR)', (r) => r.amount],
      ['Status', (r) => r.status], ['Reason', (r) => r.reason], ['Razorpay refund ID', (r) => r.razorpayRefundId], ['Started by', (r) => r.initiatedByName],
    ],
    rows: async (params) => fetchAll(await refundsQuery(params)),
  },
  attendance: {
    permission: 'attendance',
    columns: [
      ['Date', (a) => a.date], ['Customer', (a) => a.customer?.name], ['Phone', (a) => a.customer?.phone], ['Check-in', (a) => a.checkIn], ['Check-out', (a) => a.checkOut],
      ['Notes', (a) => a.notes], ['Marked by', (a) => a.markedBy?.name],
    ],
    rows: async (params) => fetchAll(await attendanceQuery(params)),
  },
  revenue: {
    permission: 'reports',
    columns: [
      ['Period', (r) => r.period], ['Payments', (r) => r.payments], ['Gross (INR)', (r) => r.gross], ['Refunds (INR)', (r) => r.refunds], ['Net (INR)', (r) => r.net],
      ['Memberships sold', (r) => r.sold], ['New customers', (r) => r.registered], ['Visits', (r) => r.visits],
    ],
    rows: async (params) => {
      const report = await buildReport(reportRange(params));
      return report.revenue.map((r, i) => ({
        ...r, sold: report.sales[i].count, registered: report.registrations[i].count, visits: report.attendance[i].visits,
      }));
    },
  },
  plans: {
    permission: 'reports',
    columns: [['Plan', (p) => p.name], ['Memberships sold', (p) => p.sales], ['Revenue (INR)', (p) => p.revenue]],
    rows: async (params) => (await buildReport(reportRange(params))).plans,
  },
};

/** Stop spreadsheet apps from running customer-supplied text as a formula. Phone numbers stay as they are. */
export const safeCell = (value) => {
  if (value == null || value === false) return '';
  if (typeof value === 'number') return value;
  const text = String(value);
  return /^[=+\-@\t\r]/.test(text) && !/^\+\d+$/.test(text) && text !== '-' ? `'${text}` : text;
};

export function toCsv(columns, rows) {
  const quote = (v) => (/[",\r\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v);
  const lines = [columns.map(([h]) => h), ...rows.map((row) => columns.map(([, get]) => safeCell(get(row))))];
  return `\uFEFF${lines.map((line) => line.map(quote).join(',')).join('\r\n')}`; // BOM: Excel needs it for UTF-8
}

export function toXlsx(columns, rows, name) {
  // Cells are typed as text, so nothing here can be evaluated as a formula.
  const cell = (value) => (typeof value === 'number' ? { value, type: Number } : value ? { value: String(value), type: String } : null);
  const data = [
    columns.map(([header]) => ({ value: header, type: String, fontWeight: 'bold' })),
    ...rows.map((row) => columns.map(([, get]) => cell(get(row)))),
  ];
  return writeExcelFile(data, {
    sheet: name,
    stickyRowsCount: 1,
    columns: columns.map(([header]) => ({ width: Math.max(14, header.length + 4) })),
  }).toBuffer();
}
