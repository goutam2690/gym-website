import { after } from 'next/server';
import { logActivity } from '@/lib/activity';
import { ApiError, adminRoute, json, readJson } from '@/lib/api';
import { newAccessToken } from '@/lib/checkout';
import { startOfDay } from '@/lib/dates';
import { withTransaction } from '@/lib/db';
import { createMembership } from '@/lib/fulfilment';
import { effectiveStatus } from '@/lib/membership';
import { notifyPurchase } from '@/lib/notifications';
import { can } from '@/lib/permissions';
import { applyTax } from '@/lib/pricing';
import { purchasesQuery, runList } from '@/lib/queries';
import { getSettings } from '@/lib/settings';
import { manualPurchaseSchema } from '@/lib/validation';
import { Customer, MembershipPlan, Payment } from '@/models';

export const GET = adminRoute('purchases.read', async (req, { admin }) => {
  const query = new URL(req.url).searchParams;
  const result = await runList(await purchasesQuery(query), query);
  const finance = can(admin, 'finance.read');
  result.items = result.items.map((p) => ({
    ...p, status: effectiveStatus(p), ...(!finance && { amount: undefined, payment: undefined }),
  }));
  return json(result);
});

/** A membership sold at the desk: payment record + membership in one transaction. */
export const POST = adminRoute('purchases.write', async (req, { admin }) => {
  const input = manualPurchaseSchema.parse(await readJson(req));
  const [customer, plan, settings] = await Promise.all([
    Customer.findById(input.customer).lean(), MembershipPlan.findById(input.plan).lean(), getSettings(),
  ]);
  if (!customer) throw new ApiError(404, 'Customer not found.');
  if (!plan) throw new ApiError(404, 'Plan not found.');
  const amount = input.method === 'complimentary' ? 0 : input.amount;
  const { total, ...tax } = applyTax(amount, settings.business, true); // the desk types what was actually collected

  const purchase = await withTransaction(async (session) => {
    const payment = new Payment({
      accessToken: newAccessToken(),
      customerSnapshot: { name: customer.name, email: customer.email, phone: customer.phone, age: customer.age, gender: customer.gender },
      plan: plan._id,
      planSnapshot: { name: plan.name, durationValue: plan.durationValue, durationUnit: plan.durationUnit },
      pricing: { originalPrice: plan.originalPrice, planPrice: total, ...tax },
      amount: total, source: 'manual', method: input.method, status: 'paid', paidAt: new Date(),
    });
    return createMembership({
      payment, customerId: customer._id, settings, session, by: admin.name, notes: input.notes,
      startDate: input.startDate ? startOfDay(input.startDate) : null,
    });
  });
  await logActivity(admin, 'create', 'purchases', purchase._id, `Added ${plan.name} for ${customer.name}`);
  if (input.notify) after(() => notifyPurchase(purchase._id));
  return json({ id: String(purchase._id) }, 201);
});
