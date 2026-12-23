'use client';

import clsx from 'clsx';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/client-api';
import { ErrorState, PageHeader, Panel, Skeleton } from '../Bits';
import { useFeedback } from '../Feedback';
import { FormFields } from '../FormFields';
import { useApi } from '../hooks';

const f = (name, label, type, extra) => ({ name, label, type, ...extra });
const titleText = [f('title', 'Title', 'text', { wide: true }), f('text', 'Text', 'textarea', { rows: 2 })];
const seo = (key, page) => [f(`${key}Title`, `${page} title`), f(`${key}Description`, `${page} description`)];

/** Tab label -> settings section + its fields. `list` sections are stored as a bare array. */
const SECTIONS = [
  { key: 'hero', label: 'Home hero', fields: [
    f('title', 'Headline', 'text', { wide: true }), f('subtitle', 'Description', 'textarea', { rows: 3 }), f('primaryLabel', 'Main button'), f('secondaryLabel', 'Second button'),
    f('images', 'Background images', 'url-images', { hint: 'Two or more images rotate. Use wide, dark photos.' }), f('videoUrl', 'Background video', 'url-image', { resourceType: 'video', hint: 'Optional. Replaces the images; the first image is used as its cover.' }),
  ] },
  { key: 'stats', label: 'Statistics', list: true, fields: [f('stats', 'Numbers on the home page', 'rows', { fields: [f('label', 'Label'), f('value', 'Number', 'number'), f('suffix', 'After the number')] })] },
  { key: 'about', label: 'About us', fields: [
    f('title', 'Title', 'text', { wide: true }), f('intro', 'Introduction', 'textarea'), f('story', 'Story', 'textarea', { rows: 8 }), f('mission', 'Mission', 'textarea'), f('vision', 'Vision', 'textarea'),
    f('images', 'Photos', 'url-images'), f('whyChoose', 'Why choose us', 'rows', { fields: titleText }), f('achievements', 'Achievements', 'rows', { fields: titleText }), f('equipment', 'Equipment', 'tags', { rows: 8 }),
  ] },
  { key: 'facilities', label: 'Facilities', list: true, fields: [f('facilities', 'Facilities and services', 'rows', { fields: [...titleText, f('image', 'Photo', 'url-image')] })] },
  { key: 'cta', label: 'Membership banner', fields: [f('title', 'Title', 'text', { wide: true }), f('text', 'Text', 'textarea', { rows: 2 }), f('buttonLabel', 'Button'), f('image', 'Photo', 'url-image')] },
  { key: 'contact', label: 'Contact', fields: [
    f('address', 'Address', 'textarea', { rows: 2 }), f('phone', 'Phone'), f('email', 'Email', 'email', { hint: 'New enquiries are also sent here' }),
    f('mapEmbedUrl', 'Google Maps embed link', 'text', { wide: true, hint: 'Optional. Without it the map is found from the address.' }), f('hours', 'Opening hours', 'rows', { fields: [f('days', 'Days'), f('time', 'Hours')] }),
  ] },
  { key: 'social', label: 'Social links', fields: [f('instagram', 'Instagram', 'url'), f('facebook', 'Facebook', 'url'), f('youtube', 'YouTube', 'url'), f('x', 'X', 'url')] },
  { key: 'general', label: 'Brand', fields: [f('siteName', 'Gym name'), f('tagline', 'Tagline'), f('logoUrl', 'Logo', 'url-image', { hint: 'Optional. Without it the gym name is shown.' })] },
  { key: 'footer', label: 'Footer', fields: [f('text', 'Footer text', 'textarea', { rows: 2 }), f('copyright', 'Copyright line', 'text', { wide: true })] },
  { key: 'seo', label: 'SEO', fields: [
    f('title', 'Home page title', 'text', { wide: true }), f('description', 'Default description', 'textarea', { rows: 2 }), f('image', 'Sharing image', 'url-image'),
    ...seo('about', 'About'), ...seo('memberships', 'Memberships'), ...seo('trainers', 'Trainers'), ...seo('gallery', 'Gallery'), ...seo('contact', 'Contact'),
  ] },
  { key: 'galleryCategories', label: 'Gallery categories', list: true, fields: [f('galleryCategories', 'Categories', 'tags', { rows: 8 })] },
  { key: 'business', label: 'Business rules', fields: [
    f('startRule', 'Memberships start', 'select', { options: [['immediate', 'On the day of purchase'], ['next_day', 'The next day'], ['next_month', 'On the 1st of the next month']] }),
    f('stackRenewals', 'Queue early renewals after the current membership', 'checkbox'),
    f('fullRefundAction', 'After a full refund', 'select', { options: [['cancel', 'Cancel the membership'], ['keep', 'Keep the membership']] }),
    f('partialRefundAction', 'After a partial refund', 'select', { options: [['keep', 'Keep the membership'], ['cancel', 'Cancel the membership']] }),
    f('couponsEnabled', 'Accept coupons at checkout', 'checkbox', { wide: true }),
    f('taxEnabled', 'Charge tax', 'checkbox'), f('taxInclusive', 'Plan prices already include tax', 'checkbox'), f('taxLabel', 'Tax name'), f('taxRate', 'Tax rate (%)', 'number'),
    f('legalName', 'Legal business name'), f('taxId', 'Tax registration number'), f('invoicePrefix', 'Invoice prefix'),
  ] },
];

export function ContentView() {
  const { data, error, reload } = useApi('/api/admin/settings');
  const [active, setActive] = useState('hero');
  const section = SECTIONS.find((s) => s.key === active);
  return (
    <>
      <PageHeader title="Website content" />
      {error ? <Panel><ErrorState message={error} onRetry={reload} /></Panel> : !data ? <Skeleton rows={8} /> : (
        <div className="grid items-start gap-6 xl:grid-cols-[13rem_1fr]">
          <nav aria-label="Sections" className="flex gap-1 overflow-x-auto xl:flex-col">
            {SECTIONS.map((s) => (
              <button key={s.key} type="button" aria-pressed={active === s.key} onClick={() => setActive(s.key)} className={clsx('min-h-10 px-3.5 text-left text-[0.95rem] whitespace-nowrap transition-colors', active === s.key ? 'bg-iron font-semibold text-chalk' : 'text-ash hover:text-chalk')}>{s.label}</button>
            ))}
          </nav>
          <SectionForm key={active} section={section} saved={data[active]} onSaved={reload} />
        </div>
      )}
    </>
  );
}

function SectionForm({ section, saved, onSaved }) {
  const { toast } = useFeedback();
  const [values, setValues] = useState(section.list ? { [section.key]: saved } : saved);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    const clean = (v) => (Array.isArray(v) ? v.filter((x) => typeof x !== 'string' || x.trim()) : v);
    const value = section.list ? clean(values[section.key]) : Object.fromEntries(Object.entries(values).map(([k, v]) => [k, clean(v)]));
    try {
      await api('/api/admin/settings', { method: 'PUT', body: { section: section.key, value } });
      toast.success('Saved. The website is updated.');
      onSaved();
    } catch (error) {
      setErrors(error.fields || {});
      toast.error(error.message);
    }
    setBusy(false);
  }
  return (
    <Panel title={section.label}>
      <form onSubmit={submit} noValidate>
        <FormFields fields={section.fields} values={values} errors={errors} onChange={(name, v) => setValues((s) => ({ ...s, [name]: v }))} />
        <Button type="submit" loading={busy} className="mt-7">Save changes</Button>
      </form>
    </Panel>
  );
}
