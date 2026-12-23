import { addDays, addMonths, startOfDay, startOfMonth } from './dates.js';

export const MEMBERSHIP_STATUSES = ['active', 'pending', 'expired', 'cancelled'];

export const durationLabel = (value, unit) => {
  if (unit === 'months' && value % 12 === 0) return durationLabel(value / 12, 'years');
  return `${value} ${value === 1 ? unit.slice(0, -1) : unit}`;
};

/** Last valid instant of a membership that starts at `start`. */
export function membershipEnd(start, value, unit) {
  const day = startOfDay(start);
  const next =
    unit === 'days' ? addDays(day, value) : addMonths(day, unit === 'years' ? value * 12 : value);
  return new Date(next.getTime() - 1);
}

/**
 * Applies the start-date rule set in Admin > Website content > Business rules.
 * With `stackRenewals`, buying early queues the new term behind the current one.
 */
export function membershipStart({ rule = 'immediate', stackRenewals = true, currentEnd = null, now = new Date() }) {
  let start = startOfDay(now);
  if (rule === 'next_day') start = addDays(start, 1);
  if (rule === 'next_month') start = startOfMonth(now, 1);
  if (stackRenewals && currentEnd && currentEnd >= start) start = new Date(new Date(currentEnd).getTime() + 1);
  return start;
}

/** The status people see: stored decision + dates. */
export function effectiveStatus({ status, startDate, endDate }, now = new Date()) {
  if (status === 'cancelled') return 'cancelled';
  if (new Date(endDate) < now) return 'expired';
  if (new Date(startDate) > now) return 'pending';
  return 'active';
}

/** The same rule as effectiveStatus, as a MongoDB filter. */
export function statusQuery(status, now = new Date()) {
  switch (status) {
    case 'cancelled': return { status: 'cancelled' };
    case 'expired': return { status: 'active', endDate: { $lt: now } };
    case 'pending': return { status: 'active', startDate: { $gt: now } };
    case 'active': return { status: 'active', startDate: { $lte: now }, endDate: { $gte: now } };
    default: return {};
  }
}
