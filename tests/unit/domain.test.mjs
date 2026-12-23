import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addMonths, dayKey, endOfDay, isDayKey, startOfDay, startOfMonth } from '../../src/lib/dates.js';
import { toCsv, safeCell } from '../../src/lib/export.js';
import { effectiveStatus, membershipEnd, membershipStart } from '../../src/lib/membership.js';
import { fromPaise, round2, toPaise } from '../../src/lib/money.js';
import { can } from '../../src/lib/permissions.js';
import { applyTax, computePricing, couponProblem } from '../../src/lib/pricing.js';
import { normalizeSettings, settingsSections } from '../../src/lib/settings-schema.js';
import { checkoutSchema, couponSchema, customerSchema, phone } from '../../src/lib/validation.js';

const business = normalizeSettings({}).business;
const plan = { _id: 'p1', originalPrice: 7497, discountedPrice: 5999 };

test('days follow the gym calendar, not UTC', () => {
  assert.equal(dayKey(new Date('2026-03-31T19:00:00Z')), '2026-04-01');
  assert.equal(startOfDay('2026-04-01').toISOString(), '2026-03-31T18:30:00.000Z');
  assert.equal(endOfDay('2026-04-01').toISOString(), '2026-04-01T18:29:59.999Z');
  assert.equal(dayKey(startOfMonth(new Date('2026-01-15'), -1)), '2025-12-01');
  assert.ok(isDayKey('2028-02-29'));
  assert.ok(!isDayKey('2026-02-30') && !isDayKey('2026-13-01') && !isDayKey('x'));
});

test('month arithmetic clamps to the end of short months', () => {
  assert.equal(dayKey(addMonths(startOfDay('2026-01-31'), 1)), '2026-02-28');
  assert.equal(dayKey(addMonths(startOfDay('2026-11-30'), 3)), '2027-02-28');
});

test('a membership ends the evening before the anniversary', () => {
  assert.equal(dayKey(membershipEnd('2026-04-01', 1, 'months')), '2026-04-30');
  assert.equal(dayKey(membershipEnd('2026-04-01', 1, 'years')), '2027-03-31');
  assert.equal(dayKey(membershipEnd('2026-04-01', 1, 'days')), '2026-04-01');
});

test('start-date rules', () => {
  const now = new Date('2026-12-23T10:00:00Z');
  const day = (o) => dayKey(membershipStart({ now, ...o }));
  assert.equal(day({}), '2026-12-23');
  assert.equal(day({ rule: 'next_day' }), '2026-12-24');
  assert.equal(day({ rule: 'next_month' }), '2027-01-01');
  assert.equal(day({ currentEnd: endOfDay('2027-01-10') }), '2027-01-11');
  assert.equal(day({ currentEnd: endOfDay('2027-01-10'), stackRenewals: false }), '2026-12-23');
});

test('status comes from dates', () => {
  const m = { status: 'active', startDate: startOfDay('2026-04-01'), endDate: endOfDay('2026-04-30') };
  assert.equal(effectiveStatus(m, new Date('2026-04-15')), 'active');
  assert.equal(effectiveStatus(m, new Date('2026-03-15')), 'pending');
  assert.equal(effectiveStatus(m, new Date('2026-05-15')), 'expired');
  assert.equal(effectiveStatus({ ...m, status: 'cancelled' }, new Date('2026-04-15')), 'cancelled');
});

test('pricing: discount, coupon, cap and tax', () => {
  assert.equal(computePricing({ plan, business }).total, 7078.82);
  const capped = computePricing({ plan, coupon: { code: 'A', type: 'percent', value: 50, maxDiscount: 1000 }, business });
  assert.equal(capped.couponDiscount, 1000);
  assert.equal(capped.total, round2(4999 * 1.18));
  assert.equal(computePricing({ plan, coupon: { code: 'A', type: 'flat', value: 99999 }, business }).total, 0);
  const inclusive = computePricing({ plan, business: { ...business, taxInclusive: true } });
  assert.equal(inclusive.total, 5999);
  assert.equal(round2(inclusive.taxableAmount + inclusive.taxAmount), 5999);
  assert.equal(computePricing({ plan, business: { ...business, taxEnabled: false } }).total, 5999);
  assert.equal(applyTax(1180, business, true).taxAmount, 180);
});

test('coupon rules', () => {
  const ok = { isActive: true, usedCount: 0, plans: [], minAmount: 0 };
  assert.equal(couponProblem(ok, plan), null);
  assert.ok(couponProblem(null, plan));
  assert.ok(couponProblem({ ...ok, isActive: false }, plan));
  assert.ok(couponProblem({ ...ok, validTo: new Date('2020-01-01') }, plan));
  assert.ok(couponProblem({ ...ok, validFrom: new Date('2999-01-01') }, plan));
  assert.ok(couponProblem({ ...ok, usageLimit: 3, usedCount: 3 }, plan));
  assert.ok(couponProblem({ ...ok, plans: ['other'] }, plan));
  assert.ok(couponProblem({ ...ok, minAmount: 6000 }, plan));
});

test('paise conversion survives floating point', () => {
  assert.equal(toPaise(7078.82), 707882);
  assert.equal(toPaise(1.15), 115);
  assert.equal(fromPaise(707882), 7078.82);
});

test('phone numbers are normalised', () => {
  for (const v of ['9876543210', '09876543210', '+91 98765 43210', '919876543210']) assert.equal(phone.parse(v), '+919876543210');
  assert.equal(phone.parse('+1 415 555 2671'), '+14155552671');
  for (const v of ['12345', '1234567890', '+911234567890', 'abc', '']) assert.ok(!phone.safeParse(v).success, v);
});

test('checkout input', () => {
  const base = { planId: 'a'.repeat(24), name: ' Asha R ', email: 'ASHA@Example.com', phone: '9876543210', age: '', checkoutKey: crypto.randomUUID() };
  const parsed = checkoutSchema.parse({ ...base, amount: 1 });
  assert.equal(parsed.email, 'asha@example.com');
  assert.equal(parsed.name, 'Asha R');
  assert.equal(parsed.age, undefined);
  assert.ok(!('amount' in parsed));
  assert.ok(!checkoutSchema.safeParse({ ...base, email: 'nope' }).success);
  assert.ok(!checkoutSchema.safeParse({ ...base, email: { $gt: '' } }).success);
  assert.ok(!checkoutSchema.safeParse({ ...base, age: 5 }).success);
});

test('empty optional numbers mean "not set", never zero', () => {
  assert.equal(couponSchema.parse({ code: 'abc', value: 5, usageLimit: '', maxDiscount: '' }).usageLimit, null);
  assert.equal(customerSchema.parse({ name: 'Asha', phone: '9876543210', age: '' }).age, null);
});

test('settings: unsafe links are rejected, damaged sections fall back', () => {
  assert.ok(!settingsSections.social.safeParse({ instagram: 'javascript:alert(1)' }).success);
  assert.ok(!settingsSections.hero.safeParse({ images: ['//evil.test/x'] }).success);
  assert.ok(!settingsSections.contact.safeParse({ mapEmbedUrl: 'https://evil.test' }).success);
  const s = normalizeSettings({ hero: 'broken', stats: 'broken', business: { taxRate: 5 } });
  assert.ok(s.hero.title && Array.isArray(s.stats) && s.galleryCategories.length);
  assert.equal(s.business.taxRate, 5);
  assert.equal(s.business.startRule, 'immediate');
});

test('CSV escapes quotes and neutralises formulas', () => {
  assert.equal(safeCell('=HYPERLINK("x")'), '\'=HYPERLINK("x")');
  assert.equal(safeCell('+919876543210'), '+919876543210');
  assert.equal(safeCell('+1+cmd|x'), "'+1+cmd|x");
  assert.match(toCsv([['A', (r) => r.a]], [{ a: 'x, "y"' }]), /"x, ""y"""/);
});

test('roles', () => {
  assert.ok(can({ role: 'superadmin' }, 'staff'));
  assert.ok(can({ role: 'manager' }, 'finance.refund') && !can({ role: 'manager' }, 'staff'));
  assert.ok(!can({ role: 'staff' }, 'finance.read') && !can(null, 'dashboard') && !can({ role: 'constructor' }, 'x'));
});
