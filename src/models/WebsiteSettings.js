import { Schema, defineModel } from './helpers.js';

const section = { type: Schema.Types.Mixed, default: {} };

// Singleton (key: "main"). Section shapes, defaults and validation live in lib/settings-schema.js,
// which every read and write passes through.
const schema = new Schema(
  {
    key: { type: String, default: 'main', unique: true },
    general: section,
    hero: section,
    stats: { type: [Schema.Types.Mixed], default: [] },
    about: section,
    facilities: { type: [Schema.Types.Mixed], default: [] },
    cta: section,
    contact: section,
    social: section,
    footer: section,
    seo: section,
    galleryCategories: { type: [String], default: undefined },
    business: section,
  },
  { timestamps: true, minimize: false }
);

export default defineModel('WebsiteSettings', schema);
