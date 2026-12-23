'use client';

// Collections that need nothing beyond the generic list + form.
import { Check, Star, X } from 'lucide-react';
import { Img } from '@/components/ui/Img';
import { formatDate, formatDateTime, dayKey } from '@/lib/dates';
import { durationLabel } from '@/lib/membership';
import { formatINR } from '@/lib/money';
import { planPrice } from '@/lib/pricing';
import { Badge, DataTable, DateInput, IconButton, PageHeader, SearchBox, Toolbar, humanize } from '../Bits';
import { useApi, useList } from '../hooks';
import { ResourcePage } from '../ResourcePage';

const onOff = (name, on, off, all) => ({ name, label: all, all, options: [['true', on], ['false', off]] });
const order = { name: 'sortOrder', label: 'Display order', type: 'number', hint: 'Lower numbers come first' };
const thumb = (url, text) => (
  <div className="flex items-center gap-3">
    {url ? <Img src={url} alt="" width={48} height={48} className="size-12 shrink-0 bg-iron object-cover" /> : <span className="grid size-12 shrink-0 place-items-center bg-iron text-ash" aria-hidden>{text[0]}</span>}
    <span className="font-medium">{text}</span>
  </div>
);

export function PlansView() {
  return (
    <ResourcePage
      title="Membership plans" noun="plan" resource="plans" search="Search plans"
      empty="No plans yet. Add your first plan and it will appear on the website."
      filters={[onOff('isActive', 'Active', 'Inactive', 'Any status')]}
      defaults={{ name: '', durationValue: 1, durationUnit: 'months', originalPrice: '', discountedPrice: '', description: '', benefits: [], facilities: [], personalTraining: false, personalTrainingNote: '', isFeatured: false, isActive: true, sortOrder: 0 }}
      columns={[
        { label: 'Plan', render: (p) => <span className="font-medium">{p.name}{p.isFeatured && <Star className="ml-2 inline size-4 fill-ember text-ember" aria-label="Popular" />}</span> },
        { label: 'Duration', render: (p) => durationLabel(p.durationValue, p.durationUnit) },
        { label: 'Price', align: 'right', render: (p) => <>{formatINR(planPrice(p))}{p.discountedPrice && <s className="ml-2 text-ash">{formatINR(p.originalPrice)}</s>}</> },
        { label: 'Status', render: (p) => <Badge status={p.isActive ? 'active' : 'inactive'} /> },
      ]}
      actions={(p, { patch }) => <button type="button" className="px-2 text-sm underline underline-offset-4 hover:text-ember" onClick={() => patch(p, { isActive: !p.isActive }, p.isActive ? 'Plan hidden from the website' : 'Plan is live on the website')}>{p.isActive ? 'Deactivate' : 'Activate'}</button>}
      fields={[
        { name: 'name', label: 'Plan name', wide: true },
        { name: 'durationValue', label: 'Duration', type: 'number' },
        { name: 'durationUnit', label: 'Unit', type: 'select', options: [['days', 'Days'], ['months', 'Months'], ['years', 'Years']] },
        { name: 'originalPrice', label: 'Original price (₹)', type: 'number' },
        { name: 'discountedPrice', label: 'Discounted price (₹)', type: 'number', hint: 'Leave empty for no discount' },
        { name: 'description', label: 'Description', type: 'textarea' },
        { name: 'benefits', label: 'Benefits', type: 'tags' },
        { name: 'facilities', label: 'Facilities included', type: 'tags' },
        { name: 'personalTraining', label: 'Includes personal training', type: 'checkbox' },
        { name: 'personalTrainingNote', label: 'Personal training details', hint: 'Such as "4 sessions a month"', showIf: (v) => v.personalTraining },
        order,
        { name: 'isFeatured', label: 'Mark as most popular', type: 'checkbox' },
        { name: 'isActive', label: 'Show on the website', type: 'checkbox' },
      ]}
    />
  );
}

export function TrainersView() {
  return (
    <ResourcePage
      title="Trainers" noun="trainer" resource="trainers" search="Search by name or specialization" empty="No trainers yet."
      filters={[onOff('isActive', 'Active', 'Inactive', 'Any status')]}
      defaults={{ name: '', designation: '', image: { url: '', publicId: '' }, experienceYears: 0, specializations: [], certifications: [], bio: '', isFeatured: false, isActive: true, sortOrder: 0 }}
      columns={[
        { label: 'Trainer', render: (t) => thumb(t.image?.url, t.name) },
        { label: 'Role', render: (t) => t.designation },
        { label: 'Experience', render: (t) => `${t.experienceYears} years`, hideOnMobile: true },
        { label: 'Status', render: (t) => <Badge status={t.isActive ? 'active' : 'inactive'} /> },
      ]}
      fields={[
        { name: 'name', label: 'Name' }, { name: 'designation', label: 'Designation' },
        { name: 'image', label: 'Photo', type: 'media', folder: 'trainers' },
        { name: 'experienceYears', label: 'Years of experience', type: 'number' }, order,
        { name: 'specializations', label: 'Specializations', type: 'tags' }, { name: 'certifications', label: 'Certifications', type: 'tags' },
        { name: 'bio', label: 'Short biography', type: 'textarea' },
        { name: 'isFeatured', label: 'Feature on the home page', type: 'checkbox' }, { name: 'isActive', label: 'Show on the website', type: 'checkbox' },
      ]}
    />
  );
}

export function GalleryView() {
  const { data: settings } = useApi('/api/admin/settings');
  const categories = (settings?.galleryCategories || []).map((c) => [c, c]);
  return (
    <ResourcePage
      title="Gallery" noun="item" resource="gallery" search="Search gallery" empty="No photos or videos yet."
      filters={[
        { name: 'category', label: 'Category', all: 'All categories', options: categories },
        { name: 'type', label: 'Type', all: 'Images and videos', options: [['image', 'Images'], ['video', 'Videos']] },
        onOff('isPublished', 'Published', 'Hidden', 'Any status'),
      ]}
      defaults={{ title: '', type: 'image', media: { url: '', publicId: '' }, poster: { url: '', publicId: '' }, category: categories[0]?.[0] || '', sortOrder: 0, isPublished: true }}
      columns={[
        { label: 'Item', render: (g) => thumb(g.type === 'video' ? g.poster?.url : g.media?.url, g.title) },
        { label: 'Category', render: (g) => g.category },
        { label: 'Type', render: (g) => humanize(g.type), hideOnMobile: true },
        { label: 'Order', align: 'right', render: (g) => g.sortOrder, hideOnMobile: true },
        { label: 'Status', render: (g) => <Badge status={g.isPublished ? 'published' : 'hidden'} /> },
      ]}
      actions={(g, { patch }) => <button type="button" className="px-2 text-sm underline underline-offset-4 hover:text-ember" onClick={() => patch(g, { isPublished: !g.isPublished }, g.isPublished ? 'Hidden from the website' : 'Published')}>{g.isPublished ? 'Hide' : 'Publish'}</button>}
      fields={[
        { name: 'title', label: 'Title', wide: true },
        { name: 'type', label: 'Type', type: 'select', options: [['image', 'Image'], ['video', 'Video']] },
        { name: 'category', label: 'Category', type: 'select', options: categories, hint: 'Edit the list under Website content' },
        { name: 'media', label: 'Image', type: 'media', folder: 'gallery', showIf: (v) => v.type === 'image' },
        { name: 'media', label: 'Video', type: 'media', folder: 'gallery', resourceType: 'video', showIf: (v) => v.type === 'video' },
        { name: 'poster', label: 'Video cover image', type: 'media', folder: 'gallery', showIf: (v) => v.type === 'video' },
        order, { name: 'isPublished', label: 'Show on the website', type: 'checkbox' },
      ]}
    />
  );
}

export function ReviewsView() {
  return (
    <ResourcePage
      title="Reviews" noun="review" resource="reviews" search="Search reviews" empty="No reviews yet. Visitors can submit them on the Reviews page."
      filters={[{ name: 'status', label: 'Status', all: 'Any status', options: ['pending', 'approved', 'rejected'].map((s) => [s, humanize(s)]) }, onOff('isFeatured', 'Featured', 'Not featured', 'Featured or not')]}
      defaults={{ name: '', image: { url: '', publicId: '' }, rating: 5, text: '', status: 'approved', isFeatured: false }}
      columns={[
        { label: 'Customer', render: (r) => <span className="font-medium whitespace-nowrap">{r.name}{r.isFeatured && <Star className="ml-2 inline size-4 fill-ember text-ember" aria-label="Featured" />}</span> },
        { label: 'Rating', render: (r) => `${r.rating} / 5` },
        { label: 'Review', render: (r) => <p className="line-clamp-2 max-w-md min-w-52 text-ash">{r.text}</p> },
        { label: 'Received', render: (r) => formatDate(r.createdAt), hideOnMobile: true },
        { label: 'Status', render: (r) => <Badge status={r.status} /> },
      ]}
      actions={(r, { patch }) => (
        <>
          {r.status !== 'approved' && <IconButton icon={Check} label="Approve review" onClick={() => patch(r, { status: 'approved' }, 'Review approved and published')} />}
          {r.status !== 'rejected' && <IconButton icon={X} label="Reject review" onClick={() => patch(r, { status: 'rejected' }, 'Review rejected')} />}
          <IconButton icon={Star} label={r.isFeatured ? 'Stop featuring' : 'Feature on the home page'} onClick={() => patch(r, { isFeatured: !r.isFeatured }, r.isFeatured ? 'No longer featured' : 'Featured on the home page')} />
        </>
      )}
      fields={[
        { name: 'name', label: 'Customer name' }, { name: 'rating', label: 'Rating', type: 'select', options: [5, 4, 3, 2, 1].map((n) => [n, `${n} out of 5`]) },
        { name: 'text', label: 'Review', type: 'textarea' }, { name: 'image', label: 'Customer photo (optional)', type: 'media', folder: 'reviews' },
        { name: 'status', label: 'Status', type: 'select', options: ['pending', 'approved', 'rejected'].map((s) => [s, humanize(s)]) },
        { name: 'isFeatured', label: 'Feature on the home page', type: 'checkbox' },
      ]}
    />
  );
}

export function FaqsView() {
  return (
    <ResourcePage
      title="FAQs" noun="question" resource="faqs" search="Search questions" empty="No questions yet."
      filters={[onOff('isActive', 'Shown', 'Hidden', 'Any status')]}
      defaults={{ question: '', answer: '', category: 'General', sortOrder: 0, isActive: true }}
      columns={[
        { label: 'Question', render: (f) => <span className="font-medium">{f.question}</span> },
        { label: 'Group', render: (f) => f.category },
        { label: 'Order', align: 'right', render: (f) => f.sortOrder, hideOnMobile: true },
        { label: 'Status', render: (f) => <Badge status={f.isActive ? 'published' : 'hidden'} /> },
      ]}
      fields={[
        { name: 'question', label: 'Question', wide: true }, { name: 'answer', label: 'Answer', type: 'textarea', rows: 6 },
        { name: 'category', label: 'Group', hint: 'Questions with the same group appear together' }, order,
        { name: 'isActive', label: 'Show on the website', type: 'checkbox' },
      ]}
    />
  );
}

export function CouponsView() {
  const { data: plans } = useApi('/api/admin/plans?limit=100');
  return (
    <ResourcePage
      title="Coupons" noun="coupon" resource="coupons" search="Search codes" empty="No coupons yet."
      filters={[onOff('isActive', 'Active', 'Inactive', 'Any status')]}
      defaults={{ code: '', type: 'percent', value: '', maxDiscount: '', minAmount: 0, plans: [], usageLimit: '', validFrom: '', validTo: '', isActive: true }}
      toForm={(c) => ({ ...c, validFrom: c.validFrom ? dayKey(c.validFrom) : '', validTo: c.validTo ? dayKey(c.validTo) : '' })}
      columns={[
        { label: 'Code', render: (c) => <span className="font-semibold">{c.code}</span> },
        { label: 'Discount', render: (c) => (c.type === 'percent' ? `${c.value}%${c.maxDiscount ? `, up to ${formatINR(c.maxDiscount)}` : ''}` : formatINR(c.value)) },
        { label: 'Used', align: 'right', render: (c) => `${c.usedCount}${c.usageLimit ? ` of ${c.usageLimit}` : ''}` },
        { label: 'Valid until', render: (c) => (c.validTo ? formatDate(c.validTo) : 'No end date'), hideOnMobile: true },
        { label: 'Status', render: (c) => <Badge status={!c.isActive ? 'inactive' : c.validTo && new Date(c.validTo) < new Date() ? 'expired' : 'active'} /> },
      ]}
      fields={[
        { name: 'code', label: 'Code' }, { name: 'type', label: 'Discount type', type: 'select', options: [['percent', 'Percentage'], ['flat', 'Fixed amount']] },
        { name: 'value', label: 'Discount value', type: 'number', hint: 'A percentage or an amount in rupees' },
        { name: 'maxDiscount', label: 'Maximum discount (₹)', type: 'number', hint: 'Optional', showIf: (v) => v.type === 'percent' },
        { name: 'minAmount', label: 'Minimum plan price (₹)', type: 'number' }, { name: 'usageLimit', label: 'Total uses allowed', type: 'number', hint: 'Leave empty for no limit' },
        { name: 'validFrom', label: 'Valid from', type: 'date' }, { name: 'validTo', label: 'Valid until', type: 'date' },
        { name: 'plans', label: 'Limit to plans', type: 'multi', options: (plans?.items || []).map((p) => [p._id, p.name]), hint: 'Choose none to allow every plan' },
        { name: 'isActive', label: 'Coupon can be used', type: 'checkbox' },
      ]}
    />
  );
}

export function StaffView() {
  const role = (r) => (r === 'superadmin' ? 'Super admin' : humanize(r));
  return (
    <ResourcePage
      title="Staff accounts" noun="account" resource="staff" search="Search staff"
      defaults={{ name: '', email: '', role: 'staff', isActive: true, password: '' }}
      deleteText="They will be signed out and lose access straight away. Their past actions stay in the activity log."
      columns={[
        { label: 'Name', render: (a) => <span className="font-medium">{a.name}</span> }, { label: 'Email', render: (a) => a.email },
        { label: 'Role', render: (a) => role(a.role) }, { label: 'Last signed in', render: (a) => (a.lastLoginAt ? formatDateTime(a.lastLoginAt) : 'Never'), hideOnMobile: true },
        { label: 'Status', render: (a) => <Badge status={a.isActive ? 'active' : 'inactive'} /> },
      ]}
      fields={(editing) => [
        { name: 'name', label: 'Name' }, { name: 'email', label: 'Email', type: 'email' },
        { name: 'role', label: 'Role', type: 'select', options: [['staff', 'Staff'], ['manager', 'Manager'], ['superadmin', 'Super admin']], hint: 'Staff: customers, attendance and enquiries. Manager: everything except staff accounts.' },
        { name: 'password', label: editing?._id ? 'New password' : 'Password', type: 'password', hint: editing?._id ? 'Leave empty to keep the current one' : 'At least 10 characters' },
        { name: 'isActive', label: 'Can sign in', type: 'checkbox' },
      ]}
    />
  );
}

export function LogsView() {
  const list = useList('/api/admin/logs', { limit: 25 });
  return (
    <>
      <PageHeader title="Activity log" />
      <Toolbar>
        <SearchBox value={list.filters.q} onChange={(v) => list.setFilter('q', v)} placeholder="Search by person or action" />
        <DateInput label="From" value={list.filters.from} onChange={(v) => list.setFilter('from', v)} />
        <DateInput label="To" value={list.filters.to} onChange={(v) => list.setFilter('to', v)} />
      </Toolbar>
      <DataTable list={list} empty="No matching activity." columns={[
        { label: 'When', render: (l) => <span className="whitespace-nowrap">{formatDateTime(l.createdAt)}</span> },
        { label: 'Who', render: (l) => l.adminName },
        { label: 'Area', render: (l) => humanize(l.entity), hideOnMobile: true },
        { label: 'What', render: (l) => l.summary || humanize(l.action) },
      ]} />
    </>
  );
}
