import { cache } from 'react';
import { Faq, Gallery, MembershipPlan, Review, Trainer } from '../models/index.js';
import { connectDB } from './db.js';
import { getSettings } from './settings.js';

// Reads for the public site. `cache` de-duplicates within one render; pages render per request,
// so an admin's change is live on the next page view.
const read = (query) =>
  cache(async (...args) => {
    await connectDB();
    return JSON.parse(JSON.stringify(await query(...args))); // plain objects for client components
  });

export const siteSettings = cache(getSettings);
export const activePlans = read(() => MembershipPlan.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 }).lean());
export const planBySlug = read((slug) => MembershipPlan.findOne({ slug: String(slug), isActive: true }).lean());
export const activeTrainers = read(() => Trainer.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 }).lean());
export const publishedGallery = read(() => Gallery.find({ isPublished: true }).sort({ sortOrder: 1, createdAt: -1 }).lean());
export const approvedReviews = read(() => Review.find({ status: 'approved' }).sort({ isFeatured: -1, createdAt: -1 }).limit(60).lean());
export const activeFaqs = read(() => Faq.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 }).lean());
