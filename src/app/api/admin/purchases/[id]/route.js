import { logActivity } from '@/lib/activity';
import { ApiError, adminRoute, json, readJson } from '@/lib/api';
import { addDays, formatDate, startOfDay } from '@/lib/dates';
import { effectiveStatus, membershipEnd } from '@/lib/membership';
import { notifyPurchase } from '@/lib/notifications';
import { can } from '@/lib/permissions';
import { purchaseActionSchema } from '@/lib/validation';
import { MembershipPurchase } from '@/models';

export const GET = adminRoute('purchases.read', async (_req, { params, admin }) => {
  const purchase = await MembershipPurchase.findById(params.id).populate('customer').populate('payment').lean();
  if (!purchase) throw new ApiError(404, 'Membership not found.');
  const finance = can(admin, 'finance.read');
  return json({ ...purchase, status: effectiveStatus(purchase), ...(!finance && { payment: undefined, amount: undefined }) });
});

export const PATCH = adminRoute('purchases.write', async (req, { params, admin }) => {
  const input = purchaseActionSchema.parse(await readJson(req));
  const purchase = await MembershipPurchase.findById(params.id).populate('customer', 'name');
  if (!purchase) throw new ApiError(404, 'Membership not found.');

  if (input.action === 'resend') {
    const notifications = await notifyPurchase(purchase._id);
    await logActivity(admin, 'resend', 'purchases', purchase._id, `Resent confirmation to ${purchase.customer?.name}`);
    return json({ notifications });
  }

  const status = effectiveStatus(purchase);
  let detail;
  if (input.action === 'extend') {
    if (status === 'cancelled') throw new ApiError(400, 'Reactivate this membership before extending it.');
    // An expired membership restarts from today, otherwise the added days could already be in the past.
    const base = status === 'expired' ? new Date(startOfDay().getTime() - 1) : purchase.endDate;
    purchase.endDate = addDays(base, input.days);
    detail = `Extended by ${input.days} days to ${formatDate(purchase.endDate)}`;
  } else if (input.action === 'activate') {
    if (status === 'active') throw new ApiError(400, 'This membership is already active.');
    if (status === 'expired') throw new ApiError(400, 'This membership has expired. Extend it instead.');
    if (purchase.startDate > new Date()) {
      purchase.startDate = startOfDay();
      purchase.endDate = membershipEnd(purchase.startDate, purchase.planSnapshot.durationValue, purchase.planSnapshot.durationUnit);
    }
    purchase.status = 'active';
    purchase.cancelledAt = undefined;
    purchase.cancelReason = undefined;
    detail = `Activated, valid until ${formatDate(purchase.endDate)}`;
  } else {
    if (status === 'cancelled') throw new ApiError(400, 'This membership is already cancelled.');
    purchase.status = 'cancelled';
    purchase.cancelledAt = new Date();
    purchase.cancelReason = input.reason;
    detail = 'Cancelled';
  }
  purchase.history.push({ action: input.action, detail: input.reason ? `${detail}. ${input.reason}` : detail, by: admin.name });
  await purchase.save();
  await logActivity(admin, input.action, 'purchases', purchase._id, `${purchase.customer?.name}: ${detail}`);
  return json({ ok: true });
});
