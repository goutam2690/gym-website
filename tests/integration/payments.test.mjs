import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { models, start, waitFor } from './harness.mjs';

const { Coupon, Customer, MembershipPlan, MembershipPurchase, Payment, Refund, WebsiteSettings } = models;
let app, plan, cookie;

before(async () => {
  app = await start('payments');
  plan = await MembershipPlan.create({ name: 'Quarter', slug: 'quarter', durationValue: 3, durationUnit: 'months', originalPrice: 7497, discountedPrice: 5999 });
  cookie = await app.admin('manager');
});
after(() => app.stop());

let n = 0;
const buyer = (extra) => ({ planId: String(plan._id), name: 'Asha Rao', email: `asha${++n}@example.com`, phone: '9876543210', checkoutKey: crypto.randomUUID(), ...extra });
const post = (path, body, opts) => app.call(path, { method: 'POST', body, ...opts });
const order = async (extra) => {
  const res = await post('/api/checkout/order', buyer(extra));
  assert.equal(res.status, 200, JSON.stringify(res.data));
  return res.data;
};
const callback = (o, p, signature = app.sign(o.orderId, p.id)) =>
  post('/api/checkout/verify', { razorpay_order_id: o.orderId, razorpay_payment_id: p.id, razorpay_signature: signature });
const record = (o) => Payment.findOne({ razorpayOrderId: o.orderId }).lean();
const buy = async (extra) => {
  const o = await order(extra);
  const p = app.razorpay.pay(o.orderId);
  assert.equal((await callback(o, p)).data.status, 'paid');
  return { o, p, payment: await record(o) };
};

test('the server sets the price and ignores a tampered amount', async () => {
  const o = await order({ amount: 1, pricing: { total: 1 } });
  assert.equal(o.amount, 707882);
  assert.equal(app.razorpay.orders.get(o.orderId).amount, 707882);
});

test('a forged signature creates nothing', async () => {
  const o = await order();
  const p = app.razorpay.pay(o.orderId);
  assert.equal((await callback(o, p, 'f'.repeat(64))).status, 400);
  assert.equal((await record(o)).purchase, null);
});

test('one membership, one coupon use and one email under racing callbacks and webhooks', async () => {
  await Coupon.create({ code: 'RACE', type: 'flat', value: 999 });
  const email = 'race@example.com';
  const o = await order({ couponCode: 'race', email });
  const p = app.razorpay.pay(o.orderId);
  const results = await Promise.all([
    ...Array.from({ length: 5 }, () => callback(o, p)),
    ...Array.from({ length: 3 }, () => app.webhook('payment.captured', { payment: { entity: p } })),
    app.call(`/api/checkout/status?token=${o.token}`),
  ]);
  assert.ok(results.every((r) => r.status === 200), JSON.stringify(results.map((r) => [r.status, r.data])));
  const payment = await record(o);
  assert.equal(await MembershipPurchase.countDocuments({ payment: payment._id }), 1);
  assert.equal(await Customer.countDocuments({ email }), 1);
  assert.equal((await Coupon.findOne({ code: 'RACE' })).usedCount, 1);
  assert.equal(payment.amount, 5900);
  const mine = () => app.mails.filter((m) => m.includes(`To: ${email}`));
  await waitFor(() => mine().length);
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(mine().length, 1);
  assert.match(mine()[0], /application\/pdf/);
  const purchase = await MembershipPurchase.findOne({ payment: payment._id }).lean();
  assert.equal(purchase.notifications.email.status, 'sent');
  assert.equal(purchase.notifications.whatsapp.status, 'skipped');
});

test('a payment for the wrong amount or order is refused', async () => {
  const o = await order();
  const cheap = app.razorpay.pay(o.orderId, 'captured', { amount: 100 });
  assert.equal((await callback(o, cheap)).status, 400);
  const other = app.razorpay.pay((await order()).orderId);
  assert.equal((await callback(o, other)).status, 400);
  assert.equal((await record(o)).purchase, null);
});

test('authorized payments are captured, failed ones create no membership', async () => {
  const a = await order();
  const p = app.razorpay.pay(a.orderId, 'authorized');
  assert.equal((await callback(a, p)).data.status, 'paid');
  assert.equal(app.razorpay.payments.get(p.id).status, 'captured');

  const b = await order();
  const failed = app.razorpay.pay(b.orderId, 'failed', { error_description: 'Declined' });
  assert.equal((await app.webhook('payment.failed', { payment: { entity: failed } })).status, 200);
  const row = await record(b);
  assert.deepEqual([row.status, row.failureReason, row.purchase], ['failed', 'Declined', null]);
  // Retrying on the same order still works.
  assert.equal((await callback(b, app.razorpay.pay(b.orderId))).data.status, 'paid');
  // A late "failed" webhook for the first attempt must not undo the paid order.
  await app.webhook('payment.failed', { payment: { entity: failed } });
  assert.equal((await record(b)).status, 'paid');
});

test('double-clicking pay reuses one order, and a paid checkout cannot be paid again', async () => {
  const body = buyer();
  const both = await Promise.all([post('/api/checkout/order', body), post('/api/checkout/order', body)]);
  assert.equal(await Payment.countDocuments({ 'customerSnapshot.email': body.email }), 1);
  assert.ok(both.some((r) => r.status === 200) && both.every((r) => [200, 409].includes(r.status)));
  const again = (await post('/api/checkout/order', body)).data;
  await callback(again, app.razorpay.pay(again.orderId));
  assert.equal((await post('/api/checkout/order', body)).data.alreadyPaid, true);
  await post('/api/checkout/abandon', { token: again.token, outcome: 'cancelled' });
  assert.equal((await record(again)).status, 'paid');
});

test('webhook alone completes a purchase when the browser was closed', async () => {
  const o = await order();
  await post('/api/checkout/abandon', { token: o.token, outcome: 'cancelled' });
  const p = app.razorpay.pay(o.orderId);
  const payload = { payment: { entity: p } };
  assert.equal((await app.webhook('order.paid', payload, { secret: 'wrong' })).status, 401);
  assert.equal((await record(o)).purchase, null);
  assert.equal((await app.webhook('order.paid', payload, { eventId: 'evt_once' })).status, 200);
  assert.equal((await app.webhook('order.paid', payload, { eventId: 'evt_once' })).data.duplicate, true);
  assert.equal((await record(o)).status, 'paid');
});

test('the status check and the admin check recover a lost callback', async () => {
  const o = await order();
  assert.equal((await app.call(`/api/checkout/status?token=${o.token}`)).data.status, 'created');
  app.razorpay.pay(o.orderId);
  assert.equal((await app.call(`/api/checkout/status?token=${o.token}`)).data.status, 'paid');
  const o2 = await order();
  app.razorpay.pay(o2.orderId);
  assert.equal((await post(`/api/admin/payments/${(await record(o2))._id}/sync`, {}, { cookie })).data.status, 'paid');
});

test('a renewal queues behind the current membership', async () => {
  const same = { email: 'renew@example.com' };
  await buy(same);
  const { payment } = await buy(same);
  const [a, b] = await MembershipPurchase.find({ customer: payment.customer }).sort({ startDate: 1 }).lean();
  assert.equal(b.startDate.getTime(), a.endDate.getTime() + 1);
});

test('a public form cannot overwrite an existing customer record', async () => {
  const same = { email: 'keep@example.com' };
  await buy(same);
  await buy({ ...same, name: 'Somebody Else' });
  assert.equal((await Customer.findOne(same)).name, 'Asha Rao');
});

test('confirmation page and invoice need the secret token', async () => {
  const { o, p, payment } = await buy();
  const page = await app.call(`/purchase/${o.token}`);
  for (const text of ['Payment successful', 'Asha Rao', p.id, 'Quarter', '₹7,078.82']) assert.ok(page.data.includes(text), text);
  assert.match(page.headers.get('x-robots-tag'), /noindex/);
  const pdf = await app.call(`/api/invoice/${o.token}`);
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  assert.equal(pdf.data.subarray(0, 5).toString(), '%PDF-');
  assert.equal((await app.call(`/api/invoice/${payment._id}`)).status, 404);
  assert.equal((await app.call(`/api/invoice/${(await order()).token}`)).status, 404);
});

test('inactive plans, bad coupons and a gateway outage fail cleanly', async () => {
  const hidden = await MembershipPlan.create({ name: 'Old', slug: 'old', durationValue: 1, originalPrice: 100, isActive: false });
  assert.equal((await post('/api/checkout/order', buyer({ planId: String(hidden._id) }))).status, 404);
  assert.equal((await post('/api/checkout/quote', { planId: String(plan._id), couponCode: 'NOPE' })).status, 400);
  app.razorpay.orderDown = true;
  const body = buyer();
  assert.equal((await post('/api/checkout/order', body)).status, 502);
  app.razorpay.orderDown = false;
  assert.equal(await Payment.countDocuments({ 'customerSnapshot.email': body.email }), 0);
  assert.equal((await post('/api/checkout/order', body)).status, 200);
});

test('refunds: partial, then parallel requests can never exceed what was paid', async () => {
  const { payment } = await buy();
  const refund = (amount) => post(`/api/admin/payments/${payment._id}/refund`, { amount, reason: 'Test' }, { cookie });
  assert.equal((await refund(1000)).data.status, 'processed');
  assert.equal((await Payment.findById(payment._id)).status, 'partially_refunded');
  assert.equal((await MembershipPurchase.findById(payment.purchase)).status, 'active');
  const codes = (await Promise.all([refund(6078.82), refund(6078.82), refund(6078.82)])).map((r) => r.status).sort();
  assert.deepEqual(codes, [201, 400, 400]);
  const row = await Payment.findById(payment._id);
  assert.deepEqual([row.status, row.refundedAmount.toFixed(2)], ['refunded', '7078.82']);
  assert.equal((await MembershipPurchase.findById(payment.purchase)).status, 'cancelled');
});

test('the refund policy setting is respected', async () => {
  await WebsiteSettings.updateOne({ key: 'main' }, { $set: { business: { fullRefundAction: 'keep' } } }, { upsert: true });
  const { payment } = await buy();
  await post(`/api/admin/payments/${payment._id}/refund`, { amount: payment.amount, reason: 'Goodwill' }, { cookie });
  assert.equal((await MembershipPurchase.findById(payment.purchase)).status, 'active');
  await WebsiteSettings.deleteMany({});
});

test('a refused refund releases the amount; a lost reply never pays twice', async () => {
  const { payment } = await buy();
  const refund = () => post(`/api/admin/payments/${payment._id}/refund`, { amount: 500, reason: 'Test' }, { cookie });
  app.razorpay.refundMode = 'refuse';
  assert.equal((await refund()).status, 502);
  assert.equal((await Payment.findById(payment._id)).refundedAmount, 0);

  app.razorpay.refundMode = 'drop';
  const lost = await refund();
  assert.equal(lost.data.status, 'pending');
  app.razorpay.refundMode = 'processed';
  assert.equal((await post(`/api/admin/refunds/${lost.data.id}/sync`, {}, { cookie })).data.status, 'processed');
  assert.equal([...app.razorpay.refunds.values()].filter((r) => r.payment_id === payment.razorpayPaymentId).length, 1);
  assert.equal((await Payment.findById(payment._id)).refundedAmount, 500);
});

test('refund webhooks settle pending refunds and record ones started in the Razorpay dashboard', async () => {
  const { payment, p } = await buy();
  app.razorpay.refundMode = 'pending';
  const { data } = await post(`/api/admin/payments/${payment._id}/refund`, { amount: 500, reason: 'Test' }, { cookie });
  app.razorpay.refundMode = 'processed';
  assert.equal(data.status, 'pending');
  const own = [...app.razorpay.refunds.values()].find((r) => r.notes.refundRecordId === data.id);
  await app.webhook('refund.processed', { refund: { entity: { ...own, status: 'processed' } } });
  assert.equal((await Refund.findById(data.id)).status, 'processed');

  const entity = { id: 'rfnd_dash', payment_id: p.id, amount: 10000, status: 'processed', notes: [] };
  await app.webhook('refund.created', { refund: { entity } });
  await app.webhook('refund.processed', { refund: { entity } });
  assert.equal(await Refund.countDocuments({ razorpayRefundId: 'rfnd_dash' }), 1);
  assert.equal((await Payment.findById(payment._id)).refundedAmount, 600);
});

test('orders are rate limited per address', async () => {
  const headers = { 'x-real-ip': '203.0.113.9' };
  const codes = [];
  for (let i = 0; i < 17; i++) codes.push((await post('/api/checkout/order', { bad: true }, { headers })).status);
  assert.equal(codes.at(-1), 429);
  assert.equal(codes[0], 400);
});
