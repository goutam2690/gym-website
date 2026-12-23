// Demo data for development. Refuses to touch a database that already has content unless --reset is
// given, and refuses to run against production. For a live site run `npm run create-admin` instead.
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import * as models from '../src/models/index.js';
import { addDays, dayKey, startOfDay, timeKey } from '../src/lib/dates.js';
import { connectDB } from '../src/lib/db.js';
import { membershipEnd } from '../src/lib/membership.js';
import { computePricing } from '../src/lib/pricing.js';
import { normalizeSettings } from '../src/lib/settings-schema.js';
import { upsertAdmin } from './admin-account.mjs';

const { ActivityLog, Attendance, Coupon, Counter, Customer, Enquiry, Faq, Gallery, MembershipPlan, MembershipPurchase, Payment, Refund, Review, Trainer, WebsiteSettings } = models;

if (process.env.NODE_ENV === 'production') throw new Error('The demo seed does not run in production. Use `npm run create-admin`.');
await connectDB();
const reset = process.argv.includes('--reset');
if (!reset && (await MembershipPlan.estimatedDocumentCount())) {
  console.log('This database already has data. Use `npm run seed:reset` to erase it and load the demo again.');
  await mongoose.disconnect();
  process.exit(0);
}
if (reset) {
  console.log(`Erasing "${mongoose.connection.name}" on ${mongoose.connection.host}...`);
  await mongoose.connection.dropDatabase();
}
await Promise.all(Object.values(models).filter((m) => m?.syncIndexes).map((m) => m.syncIndexes()));

const photo = (id, w = 1800) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;
const P = {
  squat: '1574680096145-d05b474e2155', deadlift: '1517836357463-d25dfeac3438', plate: '1549060279-7e168fcee0c2', racks: '1534438327276-14e5300c3a48',
  bright: '1540497077202-7c8a3999166f', press: '1541534741688-6078c6bfb5c5', row: '1546483875-ad9014c88eba', mono: '1571902943202-507ec2618e8f',
  bells: '1576678927484-cc907957088c', smith: '1558611848-73f7eb4001a1', sunset: '1580261450046-d0a30080dc9b', cardio: '1593079831268-3381b0db4a77',
  cage: '1590487988256-9ed24133863e', ropes: '1599058917212-d750089bc07e', dark: '1605296867304-46d5465a13f1', hall: '1623874514711-0f321325f318',
  group: '1518611012118-696072aa579a', coach: '1571019614242-c5c5dee9f50b', grip: '1583454110551-21f2fa2afe61', crunch: '1571019613454-1cb2f99b2d8b',
};

// ---- Website content -------------------------------------------------------
await WebsiteSettings.create({
  key: 'main',
  ...normalizeSettings({
    general: { siteName: 'Ironyard', tagline: 'Strength club' },
    hero: {
      title: 'Built under load.',
      subtitle: 'Serious equipment, coaches who watch your form, and a floor that opens at five every morning.',
      images: [photo(P.squat, 2400), photo(P.racks, 2400), photo(P.dark, 2400)],
    },
    stats: [
      { label: 'Members training', value: 1200, suffix: '+' }, { label: 'Certified coaches', value: 6, suffix: '' },
      { label: 'Machines and stations', value: 140, suffix: '+' }, { label: 'Years open', value: 9, suffix: '' },
    ],
    about: {
      title: 'A gym for getting strong',
      intro: 'Ironyard is a strength club for people who want to train properly, whether that is a first squat or a fortieth competition.',
      story: 'We opened with two racks, a borrowed platform and eleven members.\n\nThose members kept bringing friends, so we kept adding racks. Today the floor holds twelve of them, along with a full conditioning area and a room for classes.\n\nWhat has not changed is how we work. Someone who knows how to lift is always on the floor, and nobody trains here for a month without a coach learning their name.',
      mission: 'Teach people to lift well enough that they never need to be afraid of the bar, and give them a floor where practising that is a pleasure.',
      vision: 'A city where being strong at seventy is ordinary.',
      images: [photo(P.press), photo(P.hall)],
      achievements: [
        { title: '9 years', text: 'Open every single week, under the same owners.' }, { title: '38 medals', text: 'Won by our lifters at state and national meets.' },
        { title: '4,000 sq ft', text: 'Added in our last expansion for conditioning.' }, { title: '60 clubs', text: 'Visited us to train our coaching method.' },
      ],
      whyChoose: [
        { title: 'Coaches on the floor', text: 'Not at the desk. Ask for a form check at any hour we are open.' },
        { title: 'You will not queue for a rack', text: 'Twelve full racks, each with its own bar and plates.' },
        { title: 'A plan from day one', text: 'Every membership starts with an assessment and a written programme.' },
        { title: 'No pressure at the desk', text: 'Prices are on the website. You can join without speaking to anyone.' },
      ],
      equipment: ['12 power racks with competition bars', '4 deadlift platforms', 'Dumbbells from 2 to 60 kg', '24 cardio machines', '18 plate-loaded machines', 'Sled track, battle ropes and rowers'],
    },
    facilities: [
      { title: 'Strength floor', text: 'Racks, platforms and calibrated plates, spaced so you have room to work.', image: photo(P.racks, 1000) },
      { title: 'Conditioning zone', text: 'Ropes, rowers, sleds and bikes for the days you want to breathe hard.', image: photo(P.ropes, 1000) },
      { title: 'Personal training', text: 'One coach, one plan, and a review every four weeks.', image: photo(P.coach, 1000) },
      { title: 'Group classes', text: 'Mobility, core and strength basics in groups of twelve or fewer.', image: photo(P.group, 1000) },
      { title: 'Cardio deck', text: 'Treadmills, bikes and climbers with a clear view of the floor.', image: photo(P.cardio, 1000) },
      { title: 'Free weights', text: 'A full run of dumbbells, two pairs of every weight.', image: photo(P.bells, 1000) },
    ],
    cta: { title: 'The first session is the hard one.', text: 'Pick a plan, pay online, and train today.', buttonLabel: 'See membership plans', image: photo(P.plate) },
    contact: {
      address: 'Koregaon Park, Pune, Maharashtra 411001', phone: '+91 98765 43210', email: 'hello@example.com',
      hours: [{ days: 'Monday to Friday', time: '5:00 - 23:00' }, { days: 'Saturday', time: '6:00 - 21:00' }, { days: 'Sunday', time: '7:00 - 14:00' }],
    },
    social: { instagram: 'https://www.instagram.com/', facebook: 'https://www.facebook.com/', youtube: 'https://www.youtube.com/', x: 'https://x.com/' },
    footer: { text: 'A strength club for people who want to train properly.', copyright: '© 2026 Ironyard. All rights reserved.' },
    seo: {
      title: 'Ironyard | Strength club in Pune', image: photo(P.squat, 1200),
      description: 'Racks, platforms and coaches who watch your form. Compare membership plans and join online in minutes.',
      aboutTitle: 'About us', aboutDescription: 'How Ironyard started, how we coach, and what is on the floor.',
      membershipsTitle: 'Membership plans', membershipsDescription: 'Compare day, monthly, quarterly and annual plans, then join online.',
      trainersTitle: 'Trainers', trainersDescription: 'Meet the certified coaches who work the Ironyard floor.',
      galleryTitle: 'Gallery', galleryDescription: 'Photos of the racks, the classes and the people who train here.',
      contactTitle: 'Contact', contactDescription: 'Address, opening hours, phone and a message form.',
    },
    business: { legalName: 'Ironyard Fitness (demo)' },
  }),
});

// ---- Plans -----------------------------------------------------------------
const core = ['Full gym floor access', 'Starting assessment and programme', 'Form checks from floor coaches', 'Locker and shower access'];
const zones = ['Strength floor', 'Conditioning zone', 'Cardio deck'];
const plans = await MembershipPlan.create([
  { name: 'Monthly', slug: 'monthly', durationValue: 1, durationUnit: 'months', originalPrice: 2499, description: 'Month by month, with no commitment.', benefits: core, facilities: zones },
  { name: 'Quarter', slug: 'quarter', durationValue: 3, durationUnit: 'months', originalPrice: 7497, discountedPrice: 5999, description: 'Long enough to finish a full strength block.', benefits: [...core, '4 group classes a month', '1 guest pass'], facilities: [...zones, 'Class studio'], isFeatured: true },
  { name: 'Half year', slug: 'half-year', durationValue: 6, durationUnit: 'months', originalPrice: 14994, discountedPrice: 10499, description: 'Two blocks and a proper test at the end.', benefits: [...core, 'Unlimited group classes', '3 guest passes', 'Programme review every 6 weeks'], facilities: [...zones, 'Class studio'] },
  { name: 'Annual', slug: 'annual', durationValue: 1, durationUnit: 'years', originalPrice: 29988, discountedPrice: 17999, description: 'Our lowest price per month, for people who already know.', benefits: [...core, 'Unlimited group classes', '6 guest passes', 'Programme review every 6 weeks', 'Freeze for up to 30 days'], facilities: [...zones, 'Class studio', 'Recovery room'] },
  { name: 'Coached', slug: 'coached', durationValue: 3, durationUnit: 'months', originalPrice: 23999, discountedPrice: 19999, description: 'A quarter with your own coach.', benefits: [...core, 'Unlimited group classes', 'Personal programme, updated weekly', 'Nutrition check-ins'], facilities: [...zones, 'Class studio', 'Recovery room'], personalTraining: true, personalTrainingNote: '8 sessions a month' },
  { name: 'Day pass', slug: 'day-pass', durationValue: 1, durationUnit: 'days', originalPrice: 399, description: 'Visiting, or want to try the floor before joining.', benefits: ['Full gym floor access', 'Locker and shower access'], facilities: zones },
].map((p, i) => ({ ...p, sortOrder: i })));

await Trainer.create([
  ['Arjun Mehta', 'Head coach', '1597452485669-2c7bb5fef90d', 12, ['Powerlifting', 'Programming'], ['NSCA-CSCS', 'IPF Level 2 coach'], 'Arjun has coached lifters from their first empty bar to the national platform. He runs our Saturday squat clinic.'],
  ['Kavya Nair', 'Strength coach', '1548690312-e3b507d8c110', 8, ['Strength for beginners', 'Conditioning'], ['ACE Certified Personal Trainer', 'Kettlebell Level 1'], 'Kavya looks after most of our new members and is very good at making week one feel possible.'],
  ["Rohan D'Souza", 'Hypertrophy coach', '1611672585731-fa10603fb9e0', 6, ['Muscle building', 'Body recomposition'], ['K11 Certified Personal Trainer'], 'Rohan writes detailed training blocks and will notice if you cut a set short.'],
  ['Meera Iyer', 'Mobility and core coach', '1594381898411-846e7d193883', 7, ['Mobility', 'Core strength', 'Post-injury training'], ['FRC Mobility Specialist', 'ACE Group Fitness'], 'Meera teaches the morning mobility class and helps people come back after time off.'],
  ['Dev Kulkarni', 'Conditioning coach', '1567013127542-490d757e51fc', 5, ['HIIT', 'Fat loss'], ['CrossFit Level 2'], 'If you hear the ropes going at six in the morning, that is Dev.'],
  ['Sameer Khan', 'Personal trainer', '1581009146145-b5ef050c2e1e', 10, ['Personal training', 'Nutrition'], ['ISSA Master Trainer', 'Precision Nutrition L1'], 'Sameer works one to one with members on the Coached plan and keeps the plans simple enough to follow.'],
].map(([name, designation, id, experienceYears, specializations, certifications, bio], i) => ({
  name, designation, image: { url: photo(id, 900) }, experienceYears, specializations, certifications, bio, isFeatured: i < 4, sortOrder: i,
})));

await Gallery.create([
  ['Squat day', 'Workout', P.squat], ['The racks before opening', 'Equipment', P.racks], ['Main hall', 'Interior', P.hall], ['Chalk and iron', 'Training', P.plate],
  ['Battle ropes', 'Workout', P.ropes], ['Overhead press', 'Training', P.press], ['Dumbbell run', 'Equipment', P.bells], ['Cardio deck', 'Interior', P.cardio],
  ['Core class', 'Events', P.group], ['The cage', 'Equipment', P.cage], ['One-to-one coaching', 'Training', P.coach], ['Window rack', 'Interior', P.sunset],
  ['Single-arm rows', 'Workout', P.row], ['East wing', 'Interior', P.mono], ['Pull day', 'Workout', P.deadlift],
].map(([title, category, id], i) => ({ title, category, media: { url: photo(id, 1400) }, sortOrder: i })));

// Invented for development. Replace with real member reviews before going live.
await Review.create([
  ['Ananya P.', 5, 'I had never touched a barbell. Kavya started me with a broomstick and three months later I squat my own bodyweight.', 'approved', true],
  ['Rahul S.', 5, 'Twelve racks means I have not waited once in a year, even at seven in the evening.', 'approved', true],
  ['Neha K.', 4, 'Coaches walk around and actually correct you. Parking is tight on weekday evenings, so come by scooter.', 'approved', true],
  ['Imran A.', 5, 'Joined on my phone in the car park and was training ten minutes later.', 'approved', false],
  ['Pooja R.', 4, 'The mobility class fixed the shoulder that had bothered me since college.', 'approved', false],
  ['Karthik V.', 5, 'The programme review every six weeks keeps me honest.', 'pending', false],
  ['Demo visitor', 2, 'This one was rejected, so it never appears on the website.', 'rejected', false],
].map(([name, rating, text, status, isFeatured]) => ({ name, rating, text, status, isFeatured })));

await Faq.create([
  ['How do I join?', 'Choose a plan, enter your details and pay online. You will get a confirmation and an invoice straight away. Give your name or mobile number at the desk on your first visit.', 'Joining'],
  ['Do I need to create an account?', 'No. There is nothing to log in to. We keep your membership record at the gym.', 'Joining'],
  ['When does my membership start?', 'On the day you buy it. If you renew early, the new period starts when your current one ends.', 'Joining'],
  ['I have never lifted before. Is that a problem?', 'Not at all. Every membership includes an assessment and a starting programme, and there is always a coach on the floor.', 'Training'],
  ['Is personal training included?', 'It is included in the Coached plan. Members on other plans can ask at the desk about individual sessions.', 'Training'],
  ['Which payment methods do you accept?', 'UPI, cards, net banking and wallets online through Razorpay. You can also pay at the desk.', 'Payments'],
  ['Can I get a refund?', 'Please contact us and we will look at your case. Approved refunds go back to the original payment method.', 'Payments'],
].map(([question, answer, category], i) => ({ question, answer, category, sortOrder: i })));

const coupons = await Coupon.create([
  { code: 'FIRST10', type: 'percent', value: 10, maxDiscount: 1500, minAmount: 2000 },
  { code: 'ANNUAL2000', type: 'flat', value: 2000, plans: [plans[3]._id], usageLimit: 50 },
  { code: 'MONSOON15', type: 'percent', value: 15, validFrom: addDays(new Date(), -150), validTo: addDays(new Date(), -90), usedCount: 23 },
  { code: 'STAFFONLY', type: 'flat', value: 500, isActive: false },
]);

await Enquiry.create([
  { name: 'Sneha Joshi', email: 'sneha@example.com', phone: '+919812345601', message: 'Do you have a women-only batch in the mornings?', status: 'pending' },
  { name: 'Aditya Rao', email: 'aditya@example.com', phone: '+919812345602', message: 'Can we get a corporate rate for a team of 14?', status: 'contacted', notes: [{ text: 'Called, sending a quote on Friday.', by: 'Gym Owner' }] },
  { name: 'Farah Sheikh', email: 'farah@example.com', phone: '+919812345603', message: 'Is there parking for cars near the entrance?', status: 'resolved' },
  { name: 'Harsh Vora', email: 'harsh@example.com', phone: '+919812345604', message: 'I am recovering from a knee injury. Can a coach plan around it?', status: 'pending' },
  { name: 'Lata Shinde', email: 'lata@example.com', phone: '+919812345605', message: 'Do you offer a discount for two people joining together?', status: 'pending' },
  { name: 'Joel Mathew', email: 'joel@example.com', phone: '+919812345606', message: 'Can I freeze an annual membership while I travel?', status: 'contacted', notes: [{ text: 'Explained the 30-day freeze.', by: 'Gym Owner' }] },
]);

// ---- Twelve months of members, sales and visits ------------------------------
let seedState = 42;
const random = () => ((seedState = (seedState * 16807) % 2147483647) - 1) / 2147483646; // same data every time
const choose = (list) => list[Math.floor(random() * list.length)];
const first = ['Aarav', 'Diya', 'Kabir', 'Isha', 'Vihaan', 'Sara', 'Reyansh', 'Tara', 'Aditi', 'Nikhil', 'Zoya', 'Manav', 'Ritika', 'Yash', 'Leela', 'Omar'];
const last = ['Sharma', 'Patil', 'Reddy', 'Bose', 'Fernandes', 'Gupta', 'Menon', 'Chawla', 'Deshpande', 'Khan'];
const { business } = normalizeSettings({});
const now = new Date();
const counters = {};
const rows = { customers: [], payments: [], purchases: [], attendance: [], refunds: [] };
const id = () => new mongoose.Types.ObjectId();

for (let i = 0; i < 80; i++) {
  const name = `${first[i % first.length]} ${last[Math.floor(i / first.length + i) % last.length]}`;
  const customer = {
    _id: id(), name, email: `${name.toLowerCase().replace(' ', '.')}${i}@example.com`, phone: `+9198${String(10000000 + i * 7919).slice(-8)}`,
    age: 18 + Math.floor(random() * 38), gender: i % 2 ? 'female' : 'male', source: 'manual', isActive: true, notes: '',
  };
  let start = startOfDay(addDays(now, -Math.floor(random() * 340)));
  customer.createdAt = customer.updatedAt = new Date(start.getTime() + 9 * 3600e3);
  rows.customers.push(customer);

  for (let term = 0; term < 6 && start <= addDays(now, 25); term++) {
    const plan = choose([plans[0], plans[0], plans[1], plans[1], plans[1], plans[2], plans[3], plans[4]]);
    const pricing = computePricing({ plan, coupon: random() < 0.15 ? coupons[0] : null, business });
    // A start in the near future is an early renewal, queued behind the current term.
    const boughtAt = start > now ? addDays(now, -(1 + (i % 4))) : new Date(Math.min(start.getTime() + (8 + random() * 11) * 3600e3, now.getTime()));
    const planSnapshot = { name: plan.name, durationValue: plan.durationValue, durationUnit: plan.durationUnit };
    const month = dayKey(boughtAt).slice(0, 7).replace('-', '');
    counters[month] = (counters[month] || 0) + 1;
    const payment = {
      _id: id(), accessToken: crypto.randomBytes(24).toString('base64url'), invoiceNumber: `INV-${month}-${String(counters[month]).padStart(4, '0')}`,
      customer: customer._id, customerSnapshot: { name, email: customer.email, phone: customer.phone }, plan: plan._id, planSnapshot, pricing,
      amount: pricing.total, source: 'manual', method: choose(['upi', 'upi', 'card', 'cash']), status: 'paid', paidAt: boughtAt, createdAt: boughtAt, updatedAt: boughtAt,
    };
    const end = membershipEnd(start, plan.durationValue, plan.durationUnit);
    const purchase = {
      _id: id(), customer: customer._id, plan: plan._id, payment: payment._id, planSnapshot, startDate: start, endDate: end, amount: pricing.total, source: 'manual',
      status: 'active', history: [{ action: 'created', detail: 'Added at the desk', by: 'Demo data', at: boughtAt }], createdAt: boughtAt, updatedAt: boughtAt,
    };
    payment.purchase = purchase._id;
    if (i % 27 === 5 && term === 0) {
      const at = new Date(Math.min(addDays(boughtAt, 3), now));
      Object.assign(payment, { status: 'refunded', refundedAmount: pricing.total });
      Object.assign(purchase, { status: 'cancelled', cancelledAt: at, cancelReason: 'Full refund: moving to another city' });
      rows.refunds.push({ payment: payment._id, purchase: purchase._id, customer: customer._id, amount: pricing.total, reason: 'Moving to another city', status: 'processed', initiatedByName: 'Demo data', processedAt: at, createdAt: at, updatedAt: at });
    }
    rows.payments.push(payment);
    rows.purchases.push(purchase);
    if (purchase.status === 'cancelled' || random() > 0.72) break; // did not renew
    start = new Date(end.getTime() + 1);
  }
}
for (let d = 59; d >= 0; d--) {
  const at = addDays(now, -d);
  const weekday = at.getUTCDay();
  for (const p of rows.purchases) {
    if (p.status !== 'active' || p.startDate > at || p.endDate < at || random() > (weekday === 0 ? 0.2 : 0.48)) continue;
    const hour = choose([6, 7, 8, 17, 18, 19]);
    const minute = String(Math.floor(random() * 60)).padStart(2, '0');
    if (d === 0 && `${String(hour + 1).padStart(2, '0')}:${minute}` > timeKey(now)) continue; // not happened yet
    rows.attendance.push({ customer: p.customer, date: dayKey(at), checkIn: `${String(hour).padStart(2, '0')}:${minute}`, checkOut: `${String(hour + 1).padStart(2, '0')}:${minute}`, notes: '', createdAt: at, updatedAt: at });
  }
}
for (const [i, status] of ['failed', 'cancelled'].entries()) {
  const pricing = computePricing({ plan: plans[1], business });
  rows.payments.push({
    accessToken: crypto.randomBytes(24).toString('base64url'), customerSnapshot: { name: ['Gaurav Pillai', 'Nisha Verma'][i], email: 'demo@example.com', phone: '+919812345610' },
    plan: plans[1]._id, planSnapshot: { name: 'Quarter', durationValue: 3, durationUnit: 'months' }, pricing, amount: pricing.total, source: 'online', status,
    failureReason: status === 'failed' ? 'The bank declined the payment.' : '', createdAt: addDays(now, -2 - i), updatedAt: addDays(now, -2 - i),
  });
}

await Customer.insertMany(rows.customers, { timestamps: false });
await Payment.insertMany(rows.payments, { timestamps: false });
await MembershipPurchase.insertMany(rows.purchases, { timestamps: false });
await Refund.insertMany(rows.refunds, { timestamps: false });
await Attendance.insertMany(rows.attendance, { timestamps: false });

const nameOf = new Map(rows.customers.map((c) => [String(c._id), c.name]));
const log = (action, entity, summary, createdAt, entityId) => ({ adminName: 'Demo data', action, entity, summary, createdAt, entityId: entityId && String(entityId) });
await ActivityLog.insertMany(
  [
    ...[...rows.purchases].sort((a, b) => b.createdAt - a.createdAt).slice(0, 30)
      .map((p) => log('create', 'purchases', `Added ${p.planSnapshot.name} for ${nameOf.get(String(p.customer))}`, p.createdAt, p._id)),
    ...rows.refunds.map((r) => log('refund', 'payments', `Refund of ₹${r.amount.toLocaleString('en-IN')} requested: ${r.reason}`, r.createdAt, r.payment)),
    log('update', 'reviews', 'Updated Ananya P.', addDays(now, -4)),
    log('update', 'settings', 'Updated hero settings', addDays(now, -6)),
    log('create', 'trainers', 'Added Sameer Khan', addDays(now, -9)),
    log('export', 'customers', 'Exported 80 rows (Excel)', addDays(now, -11)),
  ],
  { timestamps: false }
);
await Counter.insertMany(Object.entries(counters).map(([month, seq]) => ({ _id: `invoice:${month}`, seq })));

console.log(`Demo data ready: ${plans.length} plans, ${rows.customers.length} customers, ${rows.purchases.length} memberships, ${rows.attendance.length} visits.`);
try {
  console.log(`Super admin ready: ${await upsertAdmin()}`);
} catch (error) {
  console.warn(`No admin account was created. ${error.message} Then run: npm run create-admin`);
}
await mongoose.disconnect();
