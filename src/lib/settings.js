import { connectDB } from './db.js';
import { WebsiteSettings } from '../models/index.js';
import { normalizeSettings } from './settings-schema.js';

export async function getSettings() {
  await connectDB();
  return normalizeSettings(await WebsiteSettings.findOne({ key: 'main' }).lean());
}
