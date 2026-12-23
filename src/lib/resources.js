// Everything the generic admin CRUD endpoints (/api/admin/[resource]) need to know per collection.
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import {
  ActivityLog, Admin, Attendance, Coupon, Customer, Enquiry, Faq, Gallery, MembershipPlan, Payment, Review, Trainer,
} from '../models/index.js';
import { deleteAsset } from './cloudinary.js';
import { dayKey, endOfDay, startOfDay } from './dates.js';
import { ApiError } from './errors.js';
import { attendanceQuery, customersQuery, dateRange, searchRegex, withMembership } from './queries.js';
import * as v from './validation.js';

/** Builds a list query from a few declarative options. */
const listBy = (Model, { search = [], flags = [], enums = {}, sort = { createdAt: -1 }, dates = false }) => async (params) => {
  const and = [];
  const q = params.get('q')?.trim();
  if (q) and.push({ $or: search.map((f) => ({ [f]: searchRegex(q) })) });
  for (const flag of flags) if (['true', 'false'].includes(params.get(flag))) and.push({ [flag]: params.get(flag) === 'true' });
  for (const [field, allowed] of Object.entries(enums)) {
    const value = params.get(field);
    if (value && (allowed === null || allowed.includes(value))) and.push({ [field]: value });
  }
  if (dates) and.push(dateRange(params, 'createdAt'));
  return { Model, filter: and.length ? { $and: and } : {}, sort };
};

const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plan';

const removeReplaced = (path, type = () => 'image') => async (before, after) => {
  const old = before?.[path]?.publicId;
  if (old && old !== after?.[path]?.publicId) await deleteAsset(old, type(before));
};

const lastSuperadminGuard = async (doc) => {
  const others = await Admin.countDocuments({ role: 'superadmin', isActive: true, _id: { $ne: doc._id } });
  if (!others) throw new ApiError(400, 'Keep at least one active super admin.');
};

export const RESOURCES = {
  customers: {
    Model: Customer, schema: v.customerSchema, label: (d) => d.name, public: false,
    read: 'customers.read', write: 'customers.write', remove: 'customers.delete',
    list: customersQuery, decorate: withMembership,
    beforeSave: async (data) => ({ ...data, gender: data.gender ?? '', ...(data.age === null && { age: undefined }) }),
    beforeRemove: async (doc) => {
      if (await Payment.exists({ customer: doc._id }))
        throw new ApiError(409, 'This customer has payment records, which must be kept. Deactivate them instead.');
    },
    afterRemove: (doc) => Attendance.deleteMany({ customer: doc._id }),
  },
  plans: {
    Model: MembershipPlan, schema: v.planSchema, label: (d) => d.name, public: true,
    read: 'purchases.read', write: 'plans', remove: 'plans',
    list: listBy(MembershipPlan, { search: ['name', 'description'], flags: ['isActive', 'isFeatured'], sort: { sortOrder: 1, createdAt: 1 } }),
    beforeSave: async (data, before) => {
      const plan = { ...before, ...data };
      if (plan.discountedPrice && plan.discountedPrice >= plan.originalPrice)
        throw new ApiError(400, 'The discounted price must be lower than the original price.', { discountedPrice: 'Must be lower than the original price' });
      if (before) return data; // keep the public URL stable when a plan is renamed
      const base = slugify(data.name);
      const taken = await MembershipPlan.exists({ slug: base });
      return { ...data, slug: taken ? `${base}-${crypto.randomBytes(3).toString('hex')}` : base };
    },
    beforeRemove: async (doc) => {
      if (await Payment.exists({ plan: doc._id }))
        throw new ApiError(409, 'This plan has been sold, so its records must be kept. Deactivate it to hide it from the website.');
    },
  },
  trainers: {
    Model: Trainer, schema: v.trainerSchema, label: (d) => d.name, public: true,
    read: 'content', write: 'content', remove: 'content',
    list: listBy(Trainer, { search: ['name', 'designation', 'specializations'], flags: ['isActive', 'isFeatured'], sort: { sortOrder: 1, createdAt: 1 } }),
    afterChange: removeReplaced('image'),
  },
  gallery: {
    Model: Gallery, schema: v.gallerySchema, label: (d) => d.title, public: true,
    read: 'content', write: 'content', remove: 'content',
    list: listBy(Gallery, { search: ['title', 'category'], flags: ['isPublished'], enums: { type: ['image', 'video'], category: null }, sort: { sortOrder: 1, createdAt: -1 } }),
    beforeSave: async (data, before) => {
      if (!(data.media ?? before?.media)?.url) throw new ApiError(400, 'Add an image or video first.', { media: 'Add a file or link' });
      return data;
    },
    afterChange: async (before, after) => {
      await removeReplaced('media', (d) => d.type)(before, after);
      await removeReplaced('poster')(before, after);
    },
  },
  reviews: {
    Model: Review, schema: v.reviewSchema, label: (d) => d.name, public: true,
    read: 'reviews', write: 'reviews', remove: 'reviews',
    list: listBy(Review, { search: ['name', 'text'], flags: ['isFeatured'], enums: { status: ['pending', 'approved', 'rejected'] } }),
    afterChange: removeReplaced('image'),
  },
  faqs: {
    Model: Faq, schema: v.faqSchema, label: (d) => d.question, public: true,
    read: 'content', write: 'content', remove: 'content',
    list: listBy(Faq, { search: ['question', 'answer'], flags: ['isActive'], sort: { sortOrder: 1, createdAt: 1 } }),
  },
  coupons: {
    Model: Coupon, schema: v.couponSchema, label: (d) => d.code, public: false,
    read: 'coupons', write: 'coupons', remove: 'coupons',
    list: listBy(Coupon, { search: ['code'], flags: ['isActive'] }),
    beforeSave: async (data, before) => {
      const next = { ...data };
      if (data.validFrom) next.validFrom = startOfDay(data.validFrom);
      if (data.validTo) next.validTo = endOfDay(data.validTo);
      const merged = { ...before, ...next };
      if (merged.type === 'percent' && merged.value > 100) throw new ApiError(400, 'A percentage cannot be above 100.', { value: 'Maximum is 100' });
      if (merged.validFrom && merged.validTo && merged.validFrom > merged.validTo)
        throw new ApiError(400, 'The end date must be after the start date.', { validTo: 'Must be after the start date' });
      return next;
    },
  },
  enquiries: {
    Model: Enquiry, label: (d) => d.name, public: false, noCreate: true,
    read: 'enquiries', write: 'enquiries', remove: 'enquiries',
    schema: v.enquiryUpdateSchema,
    list: listBy(Enquiry, { search: ['name', 'email', 'phone', 'message'], enums: { status: ['pending', 'contacted', 'resolved'] }, dates: true }),
    beforeSave: async ({ note, ...data }, before, admin) =>
      note ? { ...data, notes: [...(before.notes || []), { text: note, by: admin.name, at: new Date() }] } : data,
  },
  attendance: {
    Model: Attendance, schema: v.attendanceSchema, label: (d) => d.date, public: false,
    read: 'attendance', write: 'attendance', remove: 'attendance',
    list: attendanceQuery,
    beforeSave: async (data, before, admin) => {
      const row = { ...before, ...data };
      if (row.date > dayKey()) throw new ApiError(400, 'Attendance cannot be marked for a future date.', { date: 'Choose today or earlier' });
      if (row.checkOut && row.checkOut <= row.checkIn) throw new ApiError(400, 'Check-out must be after check-in.', { checkOut: 'Must be after check-in' });
      if (!before) {
        if (!(await Customer.exists({ _id: data.customer }))) throw new ApiError(404, 'Customer not found.');
        if (await Attendance.exists({ customer: data.customer, date: data.date }))
          throw new ApiError(409, 'Attendance is already marked for this customer on that date. Edit the existing entry instead.');
      }
      return { ...data, markedBy: admin.id };
    },
  },
  staff: {
    Model: Admin, schema: v.staffSchema, label: (d) => d.name, public: false,
    read: 'staff', write: 'staff', remove: 'staff',
    list: listBy(Admin, { search: ['name', 'email'], enums: { role: ['superadmin', 'manager', 'staff'] } }),
    beforeSave: async ({ password, ...data }, before, admin) => {
      if (!before && !password) throw new ApiError(400, 'Set a password for the new account.', { password: 'Required' });
      const demoted = before?.role === 'superadmin' && ((data.role && data.role !== 'superadmin') || data.isActive === false);
      if (demoted) await lastSuperadminGuard(before);
      if (before && String(before._id) === admin.id && data.isActive === false) throw new ApiError(400, 'You cannot deactivate your own account.');
      return {
        ...data,
        ...(password && { passwordHash: await bcrypt.hash(password, 12), ...(before && { tokenVersion: (before.tokenVersion || 0) + 1 }) }),
      };
    },
    beforeRemove: async (doc, admin) => {
      if (String(doc._id) === admin.id) throw new ApiError(400, 'You cannot delete your own account.');
      if (doc.role === 'superadmin') await lastSuperadminGuard(doc);
    },
  },
  logs: {
    Model: ActivityLog, public: false, readOnly: true, read: 'logs',
    list: listBy(ActivityLog, { search: ['adminName', 'summary', 'entity', 'action'], dates: true }),
  },
};

export function getResource(name) {
  if (!Object.hasOwn(RESOURCES, name)) throw new ApiError(404, 'Not found.');
  return RESOURCES[name];
}

