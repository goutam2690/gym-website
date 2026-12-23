import { z } from 'zod';

const text = (max = 200, fallback = '') => z.string().trim().max(max).default(fallback);
/** Blank, absolute http(s), or a path on this site. Rejects javascript: and data: links. */
export const link = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => !v || /^https?:\/\/\S+$/i.test(v) || /^\/(?!\/)\S*$/.test(v), 'Enter a full link starting with https://')
  .default('');
const pair = z.object({ title: text(120), text: text(600) });

export const settingsSections = {
  general: z.object({ siteName: text(60, 'Ironyard'), tagline: text(120, 'Strength club'), logoUrl: link }),
  hero: z.object({
    title: text(120, 'Built under load.'),
    subtitle: text(300, 'Serious equipment, coaches who watch your form, and a floor that opens at five.'),
    images: z.array(link).max(6).default([]),
    videoUrl: link,
    primaryLabel: text(40, 'Join now'),
    secondaryLabel: text(40, 'Explore membership'),
  }),
  stats: z
    .array(z.object({ label: text(60), value: z.coerce.number().min(0).default(0), suffix: text(6) }))
    .max(8)
    .default([]),
  about: z.object({
    title: text(120, 'About us'),
    intro: text(600),
    story: text(4000),
    mission: text(800),
    vision: text(800),
    images: z.array(link).max(6).default([]),
    achievements: z.array(pair).max(12).default([]),
    whyChoose: z.array(pair).max(12).default([]),
    equipment: z.array(text(120)).max(40).default([]),
  }),
  facilities: z
    .array(z.object({ title: text(80), text: text(400), image: link }))
    .max(16)
    .default([]),
  cta: z.object({
    title: text(120, 'Your first session is the hard one.'),
    text: text(300, 'Pick a plan, pay online, and train today.'),
    buttonLabel: text(40, 'See membership plans'),
    image: link,
  }),
  contact: z.object({
    address: text(300),
    phone: text(30),
    whatsapp: text(30),
    email: text(120),
    mapEmbedUrl: z
      .string()
      .trim()
      .max(2000)
      .refine((v) => !v || v.startsWith('https://www.google.com/maps'), 'Use the link from Google Maps > Share > Embed a map')
      .default(''),
    hours: z.array(z.object({ days: text(60), time: text(60) })).max(8).default([]),
  }),
  social: z.object({ instagram: link, facebook: link, youtube: link, x: link }),
  footer: z.object({ text: text(300), copyright: text(160) }),
  seo: z.object({
    title: text(120, 'Ironyard | Strength club'),
    description: text(300, 'Strength, conditioning and coaching. View plans and join online.'),
    image: link,
    aboutTitle: text(120), aboutDescription: text(300),
    membershipsTitle: text(120), membershipsDescription: text(300),
    trainersTitle: text(120), trainersDescription: text(300),
    galleryTitle: text(120), galleryDescription: text(300),
    contactTitle: text(120), contactDescription: text(300),
  }),
  galleryCategories: z
    .array(z.string().trim().min(1).max(40))
    .min(1, 'Keep at least one category')
    .max(20)
    .default(['Workout', 'Equipment', 'Interior', 'Events', 'Training']),
  business: z.object({
    legalName: text(120),
    taxId: text(40),
    taxEnabled: z.boolean().default(true),
    taxLabel: text(20, 'GST'),
    taxRate: z.coerce.number().min(0).max(50).default(18),
    taxInclusive: z.boolean().default(false),
    couponsEnabled: z.boolean().default(true),
    invoicePrefix: text(10, 'INV'),
    startRule: z.enum(['immediate', 'next_day', 'next_month']).default('immediate'),
    stackRenewals: z.boolean().default(true),
    fullRefundAction: z.enum(['cancel', 'keep']).default('cancel'),
    partialRefundAction: z.enum(['cancel', 'keep']).default('keep'),
  }),
};

const LISTS = new Set(['stats', 'facilities', 'galleryCategories']);

/** Fill gaps in stored settings with defaults; a malformed section falls back rather than crashing the site. */
export function normalizeSettings(raw = {}) {
  const out = {};
  for (const [name, schema] of Object.entries(settingsSections)) {
    const empty = LISTS.has(name) ? undefined : {};
    const parsed = schema.safeParse(raw?.[name] ?? empty);
    out[name] = parsed.success ? parsed.data : schema.parse(empty);
  }
  return out;
}
