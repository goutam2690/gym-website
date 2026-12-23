import { z } from 'zod';
import { isDayKey } from './dates.js';
import { link } from './settings-schema.js';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid selection');
const text = (max) => z.string().trim().max(max, `Keep this under ${max} characters`);
const required = (max, message = 'This field is required') => text(max).min(1, message);
const list = (max = 30) => z.array(text(160)).max(max).transform((items) => items.filter(Boolean)).default([]);
const media = z.object({ url: link, publicId: text(200).default('') }).default({ url: '', publicId: '' });
const order = z.coerce.number().int().min(-9999).max(9999).default(0);
/** '' or null means "not set"; z.coerce alone would turn both into 0. */
const optionalNumber = (schema) => z.preprocess((v) => (v === '' || v == null ? null : v), schema.nullable()).default(null);

/** Indian numbers may be typed with or without +91; everything is stored in E.164 form. */
export const phone = z
  .string()
  .trim()
  .transform((v) => {
    const compact = v.replace(/[\s()-]/g, '');
    if (/^[6-9]\d{9}$/.test(compact)) return `+91${compact}`;
    if (/^0[6-9]\d{9}$/.test(compact)) return `+91${compact.slice(1)}`;
    if (/^91[6-9]\d{9}$/.test(compact)) return `+${compact}`;
    return compact;
  })
  .refine((v) => /^\+[1-9]\d{7,14}$/.test(v) && (!v.startsWith('+91') || /^\+91[6-9]\d{9}$/.test(v)), 'Enter a valid mobile number');

const email = z.string().trim().toLowerCase().max(120).pipe(z.email('Enter a valid email address'));
const personName = z.string().trim().min(2, 'Enter your full name').max(80);
const age = z.preprocess(
  (v) => (v === '' || v == null ? undefined : v),
  z.coerce.number().int().min(12, 'Minimum age is 12').max(100, 'Enter a valid age').optional()
);
const gender = z.enum(['male', 'female', 'other', '']).default('');

export const checkoutSchema = z.object({
  planId: objectId,
  name: personName,
  email,
  phone,
  age,
  gender,
  couponCode: text(30).toUpperCase().default(''),
  checkoutKey: z.uuid(),
});
export const quoteSchema = z.object({ planId: objectId, couponCode: text(30).toUpperCase().default('') });
export const verifySchema = z.object({
  razorpay_order_id: required(60),
  razorpay_payment_id: required(60),
  razorpay_signature: required(200),
});

export const contactSchema = z.object({ name: personName, email, phone, message: required(2000, 'Write a short message') });
export const publicReviewSchema = z.object({
  name: personName,
  rating: z.coerce.number().int().min(1, 'Choose a rating').max(5),
  text: z.string().trim().min(10, 'Tell us a little more').max(1000),
});

export const password = z.string().min(10, 'Use at least 10 characters').max(72, 'Use 72 characters or fewer');
export const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password').max(200) });

const day = z.string().refine(isDayKey, 'Choose a valid date');
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a time such as 07:30');
const optionalDay = z.preprocess((v) => v || null, day.nullable()).default(null);

export const customerSchema = z.object({
  name: personName,
  email: z.union([z.literal(''), email]).default(''),
  phone,
  age: optionalNumber(z.coerce.number().int().min(12).max(100)),
  gender,
  isActive: z.boolean().default(true),
  notes: text(2000).default(''),
});

export const planSchema = z.object({
  name: required(60),
  durationValue: z.coerce.number().int().min(1).max(730),
  durationUnit: z.enum(['days', 'months', 'years']).default('months'),
  originalPrice: z.coerce.number().min(1, 'Enter a price').max(10_000_000),
  discountedPrice: optionalNumber(z.coerce.number().min(1).max(10_000_000)),
  description: text(600).default(''),
  benefits: list(),
  facilities: list(),
  personalTraining: z.boolean().default(false),
  personalTrainingNote: text(120).default(''),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: order,
});

export const trainerSchema = z.object({
  name: required(80),
  designation: required(80),
  image: media,
  experienceYears: z.coerce.number().min(0).max(60).default(0),
  specializations: list(),
  certifications: list(),
  bio: text(1000).default(''),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: order,
});

export const gallerySchema = z.object({
  title: required(120),
  type: z.enum(['image', 'video']).default('image'),
  media,
  poster: media,
  category: required(40, 'Choose a category'),
  sortOrder: order,
  isPublished: z.boolean().default(true),
});

export const reviewSchema = z.object({
  name: required(80),
  image: media,
  rating: z.coerce.number().int().min(1).max(5),
  text: required(1000),
  status: z.enum(['pending', 'approved', 'rejected']).default('pending'),
  isFeatured: z.boolean().default(false),
});

export const faqSchema = z.object({
  question: required(240),
  answer: required(2000),
  category: text(40).default('General'),
  sortOrder: order,
  isActive: z.boolean().default(true),
});

export const couponSchema = z.object({
  code: required(30).toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, 'Use 3-30 letters, numbers, - or _'),
  type: z.enum(['percent', 'flat']).default('percent'),
  value: z.coerce.number().min(1),
  maxDiscount: optionalNumber(z.coerce.number().min(1)),
  minAmount: z.coerce.number().min(0).default(0),
  plans: z.array(objectId).max(50).default([]),
  usageLimit: optionalNumber(z.coerce.number().int().min(1)),
  validFrom: optionalDay,
  validTo: optionalDay,
  isActive: z.boolean().default(true),
});

export const enquiryUpdateSchema = z.object({
  status: z.enum(['pending', 'contacted', 'resolved']),
  note: text(1000).default(''),
});

export const attendanceSchema = z.object({
  customer: objectId,
  date: day,
  checkIn: clock,
  checkOut: z.union([z.literal(''), clock]).default(''),
  notes: text(300).default(''),
});

export const staffSchema = z.object({
  name: required(80),
  email,
  role: z.enum(['superadmin', 'manager', 'staff']).default('staff'),
  isActive: z.boolean().default(true),
  password: z.union([z.literal(''), password]).default(''),
});

const reason = text(300).default('');
export const manualPurchaseSchema = z.object({
  customer: objectId,
  plan: objectId,
  startDate: optionalDay,
  amount: z.coerce.number().min(0).max(10_000_000),
  method: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'complimentary']),
  notes: text(500).default(''),
  notify: z.boolean().default(false),
});
export const purchaseActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('extend'), days: z.coerce.number().int().min(1).max(730), reason }),
  z.object({ action: z.literal('activate'), reason }),
  z.object({ action: z.literal('cancel'), reason }),
  z.object({ action: z.literal('resend') }),
]);
export const refundSchema = z.object({
  amount: z.coerce.number().min(1, 'Enter an amount of at least ₹1').transform((n) => Math.round(n * 100) / 100),
  reason: required(300, 'Give a reason for the refund'),
});
