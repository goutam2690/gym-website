import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { dayKey } from '../../src/lib/dates.js';
import { models, start, waitFor } from './harness.mjs';

const { ActivityLog, Admin, Attendance, Customer, Enquiry, MembershipPlan, MembershipPurchase, Payment, Review } = models;
let app, owner, manager, staff;

before(async () => {
  app = await start('admin');
  owner = await app.admin('superadmin');
  manager = await app.admin('manager');
  staff = await app.admin('staff');
});
after(() => app.stop());

const req = (method) => (path, body, cookie = owner, headers) => app.call(`/api/admin/${path}`, { method, body, cookie, headers });
const [get, post, patch, del, put] = [(p, c) => req('GET')(p, undefined, c), req('POST'), req('PATCH'), (p, c) => req('DELETE')(p, undefined, c), req('PUT')];
const created = async (path, body, cookie) => {
  const res = await post(path, body, cookie);
  assert.equal(res.status, 201, `${path}: ${JSON.stringify(res.data)}`);
  return res.data.id;
};
const planBody = { name: 'Monthly', durationValue: 1, durationUnit: 'months', originalPrice: 2000, benefits: ['Floor', ''], isFeatured: true };
let phoneNo = 9800000000;
const customerBody = (extra) => ({ name: 'Ravi Kumar', phone: String(phoneNo++), email: '', age: '', ...extra });

test('nothing in the admin API or panel opens without a valid session', async () => {
  const paths = ['dashboard', 'reports', 'customers', 'plans', 'purchases', 'payments', 'refunds', 'attendance', 'attendance/summary', 'trainers', 'gallery', 'reviews', 'enquiries', 'faqs', 'coupons', 'staff', 'logs', 'settings', 'export/customers'];
  for (const cookie of [undefined, 'gym_admin=forged', `${owner}x`]) {
    const codes = await Promise.all(paths.map((p) => app.call(`/api/admin/${p}`, { cookie }).then((r) => r.status)));
    assert.deepEqual([...new Set(codes)], [401]);
  }
  const page = await app.call('/admin/customers');
  assert.equal(page.status, 307);
  assert.match(page.headers.get('location'), /\/admin\/login$/);
});

test('login rejects wrong passwords, operator injection and cross-site requests', async () => {
  const login = (body, headers) => app.call('/api/admin/auth/login', { method: 'POST', body, headers });
  assert.equal((await login({ email: 'manager@example.com', password: 'wrong' })).status, 401);
  assert.equal((await login({ email: 'nobody@example.com', password: 'wrong' })).status, 401);
  assert.equal((await login({ email: { $ne: null }, password: { $ne: null } })).status, 400);
  assert.equal((await login({ email: 'manager@example.com', password: 'correct-horse-9' }, { Origin: 'https://evil.test' })).status, 403);
  const ok = await login({ email: 'manager@example.com', password: 'correct-horse-9' });
  assert.match(ok.headers.get('set-cookie'), /HttpOnly/i);
  assert.match(ok.headers.get('set-cookie'), /Secure/i);
  const codes = [];
  for (let i = 0; i < 11; i++) codes.push((await login({ email: 'target@example.com', password: 'x' })).status);
  assert.equal(codes.at(-1), 429);
});

test('roles are enforced by the API', async () => {
  for (const path of ['payments', 'refunds', 'reports', 'settings', 'coupons', 'staff', 'logs', 'export/transactions', 'export/purchases'])
    assert.equal((await get(path, staff)).status, 403, path);
  assert.equal((await post('plans', planBody, staff)).status, 403);
  assert.equal((await get('staff', manager)).status, 403);
  assert.equal((await get('customers', staff)).status, 200);
  assert.equal((await get('dashboard', staff)).data.stats.totalRevenue, undefined);
  assert.notEqual((await get('dashboard', manager)).data.stats.totalRevenue, undefined);
});

test('plan changes reach the website at once', async () => {
  const id = await created('plans', planBody);
  assert.deepEqual((await MembershipPlan.findById(id).lean()).benefits, ['Floor']);
  assert.match((await app.call('/memberships')).data, /₹2,000/);
  assert.equal((await patch(`plans/${id}`, { discountedPrice: 2500 })).status, 400);
  assert.equal((await patch(`plans/${id}`, { discountedPrice: 1500 })).status, 200);
  const after = await MembershipPlan.findById(id).lean();
  assert.deepEqual([after.isFeatured, after.benefits.length, after.durationUnit], [true, 1, 'months'], 'a partial update must not reset other fields');
  assert.match((await app.call('/memberships')).data, /₹1,500/);
  await patch(`plans/${id}`, { isActive: false });
  assert.doesNotMatch((await app.call('/memberships')).data, /₹1,500/);
  assert.match((await app.call('/checkout/monthly')).data, /This page has left the gym/);
  assert.equal((await del(`plans/${id}`)).status, 200);
});

test('website settings are validated and shown', async () => {
  const save = (section, value, cookie) => put('settings', { section, value }, cookie);
  assert.equal((await save('hero', { title: 'Lift <script>alert(1)</script>', images: [] })).status, 200);
  const home = (await app.call('/')).data;
  assert.ok(home.includes('Lift &lt;script&gt;') && !home.includes('<script>alert(1)</script>'));
  assert.equal((await save('social', { instagram: 'javascript:alert(1)' })).status, 400);
  assert.equal((await save('__proto__', {})).status, 400);
  assert.equal((await save('hero', { title: 'x' }, staff)).status, 403);
  await save('contact', { address: 'Test Lane', email: 'desk@example.com' });
  assert.match((await app.call('/contact')).data, /Test Lane/);
});

test('content collections: create, read, update, delete', async () => {
  const media = { url: 'https://images.unsplash.com/photo-1', publicId: '' };
  const cases = [
    ['trainers', { name: 'Coach Tia', designation: 'Coach', image: media, experienceYears: '4' }, { designation: 'Head coach' }, '/trainers', 'Head coach'],
    ['gallery', { title: 'Main floor shot', media, category: 'Interior' }, { title: 'Upper floor shot' }, '/gallery', 'Upper floor shot'],
    ['faqs', { question: 'Is there parking?', answer: 'Yes' }, { question: 'Is there bike parking?' }, '/faqs', 'Is there bike parking?'],
  ];
  for (const [path, body, change, page, text] of cases) {
    const id = await created(path, body);
    assert.equal((await patch(`${path}/${id}`, change)).status, 200);
    assert.equal((await get(`${path}?q=${encodeURIComponent(Object.values(change)[0])}`)).data.total, 1, path);
    assert.ok((await app.call(page)).data.includes(text), page);
    assert.equal((await del(`${path}/${id}`)).status, 200);
    assert.ok(!(await app.call(page)).data.includes(text), page);
    assert.equal((await patch(`${path}/${id}`, change)).status, 404);
  }
  assert.equal((await post('gallery', { title: 'No file', category: 'Interior' })).status, 400);
  assert.equal((await get('constructor')).status, 404);
  assert.equal((await patch('trainers/not-an-id', { name: 'x' })).status, 404);
});

test('reviews need approval, and visitors cannot approve their own', async () => {
  const text = 'Great floor and patient coaches.';
  const sent = await app.call('/api/reviews', { method: 'POST', body: { name: 'Visitor', rating: 5, text, status: 'approved', isFeatured: true } });
  assert.equal(sent.status, 201);
  const review = await Review.findOne({ text }).lean();
  assert.deepEqual([review.status, review.isFeatured], ['pending', false]);
  assert.ok(!(await app.call('/reviews')).data.includes(text));
  await patch(`reviews/${review._id}`, { status: 'approved' });
  assert.ok((await app.call('/reviews')).data.includes(text));
  await patch(`reviews/${review._id}`, { status: 'rejected' });
  assert.ok(!(await app.call('/reviews')).data.includes(text));
});

test('contact enquiries reach the panel and the inbox', async () => {
  const body = { name: 'Mina Das', email: 'mina@example.com', phone: '9811111111', message: 'Do you open <b>early</b>?' };
  assert.equal((await app.call('/api/contact', { method: 'POST', body: { ...body, phone: '1' } })).status, 400);
  assert.equal((await app.call('/api/contact', { method: 'POST', body })).status, 201);
  const mail = await waitFor(() => app.mails.find((m) => m.includes('New enquiry from Mina Das')));
  assert.ok(mail.includes('&lt;b&gt;early'));
  const { _id } = await Enquiry.findOne({ email: body.email });
  await patch(`enquiries/${_id}`, { status: 'contacted', note: 'Called back' }, staff);
  const saved = await Enquiry.findById(_id).lean();
  assert.deepEqual([saved.status, saved.notes[0].text, saved.notes[0].by, saved.message], ['contacted', 'Called back', 'Test staff', body.message]);
  assert.equal((await get('enquiries?status=contacted&q=mina')).data.total, 1);
});

test('desk sale, extend, cancel, reactivate, and record protection', async () => {
  const plan = await created('plans', { ...planBody, name: 'Desk plan' });
  const customer = await created('customers', customerBody());
  assert.equal((await post('customers', customerBody({ phone: String(phoneNo - 1) }))).status, 409);
  const id = await created('purchases', { customer, plan, amount: 1180, method: 'cash' }, manager);
  assert.equal((await post('purchases', { customer, plan, amount: 1, method: 'cash' }, staff)).status, 403);
  let row = await MembershipPurchase.findById(id).lean();
  const payment = await Payment.findById(row.payment).lean();
  assert.deepEqual([payment.amount, payment.pricing.taxAmount, payment.status, payment.method], [1180, 180, 'paid', 'cash']);
  assert.match(payment.invoiceNumber, /^INV-\d{6}-\d{4}$/);
  assert.equal(dayKey(row.startDate), dayKey());

  const act = (body) => patch(`purchases/${id}`, body);
  await act({ action: 'extend', days: 10 });
  assert.equal((await MembershipPurchase.findById(id)).endDate - row.endDate, 10 * 864e5);
  assert.equal((await get('customers?membership=active')).data.total, 1);
  assert.equal((await act({ action: 'cancel', reason: 'Moved' })).status, 200);
  assert.equal((await act({ action: 'extend', days: 5 })).status, 400);
  assert.equal((await get('customers?membership=cancelled')).data.items[0].membership.status, 'cancelled');
  assert.equal((await act({ action: 'activate' })).status, 200);

  await MembershipPurchase.updateOne({ _id: id }, { startDate: new Date('2020-01-01'), endDate: new Date('2020-02-01') });
  assert.equal((await get('purchases?status=expired')).data.total, 1);
  assert.equal((await act({ action: 'extend', days: 1 })).status, 200);
  row = await MembershipPurchase.findById(id).lean();
  assert.equal(dayKey(row.endDate), dayKey());
  assert.equal(row.history.length, 5);

  assert.equal((await del(`customers/${customer}`)).status, 409);
  assert.equal((await del(`plans/${plan}`)).status, 409);
  const hidden = (await get(`purchases/${id}`, staff)).data;
  assert.equal(hidden.payment, undefined);
  assert.equal(hidden.amount, undefined);
  const details = (await get(`customers/${customer}/details`)).data;
  assert.deepEqual([details.purchases.length, details.payments.length], [1, 1]);
  assert.equal((await get(`customers/${customer}/details`, staff)).data.payments, null);

  const refund = await post(`payments/${payment._id}/refund`, { amount: 1180, reason: 'Moved' }, manager);
  assert.equal(refund.data.status, 'processed');
  assert.equal(app.razorpay.refundCalls, 0, 'desk refunds never call Razorpay');
  const report = (await get('reports')).data;
  assert.deepEqual([report.totals.gross, report.totals.refunds, report.totals.net], [1180, 1180, 0]);
  assert.equal(report.revenue.length, 30);
});

test('attendance rules', async () => {
  const customer = await created('customers', customerBody({ name: 'Att Endee' }), staff);
  const visit = { customer, date: dayKey(), checkIn: '07:00' };
  const id = await created('attendance', visit, staff);
  assert.equal((await post('attendance', visit)).status, 409);
  assert.equal((await post('attendance', { ...visit, date: '2999-01-01' })).status, 400);
  assert.equal((await post('attendance', { ...visit, date: '2026-01-05', checkOut: '06:00' })).status, 400);
  assert.equal((await patch(`attendance/${id}`, { checkOut: '08:15' })).status, 200);
  const saved = await Attendance.findById(id).lean();
  assert.deepEqual([saved.checkIn, saved.checkOut], ['07:00', '08:15']);
  assert.equal((await get(`attendance?date=${dayKey()}&q=endee`)).data.total, 1);
  const month = (await get(`attendance/summary?month=${dayKey().slice(0, 7)}&customer=${customer}`)).data;
  assert.deepEqual([month.byCustomer[0].name, month.byCustomer[0].visits], ['Att Endee', 1]);
});

test('search treats input as text; exports match the filters and are safe to open', async () => {
  await created('customers', customerBody({ name: '=cmd|calc (x)' }));
  assert.equal((await get(`customers?q=${encodeURIComponent('.*')}`)).data.total, 0);
  assert.equal((await get(`customers?q=${encodeURIComponent('(x)')}`)).data.total, 1);
  const csv = await get(`export/customers?format=csv&q=${encodeURIComponent('(x)')}`);
  assert.ok(csv.data.includes("'=cmd|calc (x)"));
  assert.equal(csv.data.trim().split('\r\n').length, 2);
  for (const type of ['customers', 'purchases', 'transactions', 'refunds', 'attendance', 'revenue', 'plans']) {
    const xlsx = await get(`export/${type}?format=xlsx`);
    assert.equal(xlsx.status, 200, type);
    assert.equal(xlsx.data.subarray(0, 2).toString(), 'PK', type);
    assert.equal((await get(`export/${type}?format=csv`)).status, 200, type);
  }
});

test('staff accounts: password never leaks, last super admin is protected, deactivation is immediate', async () => {
  const res = await post('staff', { name: 'New Person', email: 'new@example.com', role: 'staff', password: 'long-enough-1' });
  assert.equal(res.status, 201);
  assert.ok(!JSON.stringify(res.data).includes('$2'));
  assert.ok(!JSON.stringify((await get('staff')).data).includes('passwordHash'));
  const me = await Admin.findOne({ role: 'superadmin' });
  assert.equal((await patch(`staff/${me._id}`, { role: 'staff' })).status, 400);
  assert.equal((await del(`staff/${me._id}`)).status, 400);
  const login = await app.call('/api/admin/auth/login', { method: 'POST', body: { email: 'new@example.com', password: 'long-enough-1' } });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  assert.equal((await get('customers', cookie)).status, 200);
  await patch(`staff/${res.data.id}`, { isActive: false });
  assert.equal((await get('customers', cookie)).status, 401);
});

test('password reset by email works once and signs out old sessions', async () => {
  const forgot = (email) => app.call('/api/admin/auth/forgot', { method: 'POST', body: { email } });
  assert.deepEqual((await forgot('nobody@example.com')).data, (await forgot('staff@example.com')).data);
  const mail = await waitFor(() => app.mails.find((m) => m.includes('Reset your admin password')));
  const token = mail.match(/reset\?token=([\w-]+)/)[1];
  const reset = () => app.call('/api/admin/auth/reset', { method: 'POST', body: { token, password: 'brand-new-pass-1' } });
  assert.equal((await reset()).status, 200);
  assert.equal((await reset()).status, 400);
  assert.equal((await get('customers', staff)).status, 401);
  const login = await app.call('/api/admin/auth/login', { method: 'POST', body: { email: 'staff@example.com', password: 'brand-new-pass-1' } });
  assert.equal(login.status, 200);
});

test('important actions are in the activity log, and the log cannot be edited', async () => {
  const actions = await ActivityLog.distinct('action');
  for (const a of ['create', 'update', 'delete', 'extend', 'cancel', 'activate', 'refund', 'export', 'login']) assert.ok(actions.includes(a), a);
  const { _id } = await ActivityLog.findOne();
  assert.equal((await del(`logs/${_id}`)).status, 405);
  assert.equal((await post('logs', {})).status, 405);
  assert.ok(await Customer.exists({}));
});

test('every page renders on the server without errors', async () => {
  await created('plans', { ...planBody, name: 'Render check' });
  const site = ['/', '/about', '/memberships', '/trainers', '/gallery', '/reviews', '/faqs', '/contact', '/checkout/render-check', '/admin/login', '/admin/forgot', '/admin/reset?token=x'];
  const panel = ['', '/reports', '/customers', '/purchases', '/attendance', '/enquiries', '/payments', '/plans', '/coupons', '/content', '/trainers', '/gallery', '/reviews', '/faqs', '/staff', '/logs', '/account'];
  for (const path of [...site, ...panel.map((p) => `/admin${p}`)]) {
    const res = await app.call(path, { cookie: owner });
    assert.equal(res.status, 200, path);
    assert.match(res.data, /<h1|role="status"/, path);
  }
  assert.doesNotMatch(app.log(), /⨯/, app.log().slice(-1500));
});
