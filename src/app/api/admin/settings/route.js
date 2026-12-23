import { logActivity } from '@/lib/activity';
import { ApiError, adminRoute, json, readJson } from '@/lib/api';
import { settingsSections } from '@/lib/settings-schema';
import { getSettings } from '@/lib/settings';
import { WebsiteSettings } from '@/models';

export const GET = adminRoute('content', async () => json(await getSettings()));

/** Body: { section, value }. Saving one section at a time keeps two editors from overwriting each other. */
export const PUT = adminRoute('settings', async (req, { admin }) => {
  const { section, value } = await readJson(req);
  if (!Object.hasOwn(settingsSections, section)) throw new ApiError(400, 'Unknown settings section.');
  const data = settingsSections[section].parse(value);
  await WebsiteSettings.updateOne({ key: 'main' }, { $set: { [section]: data } }, { upsert: true });
  await logActivity(admin, 'update', 'settings', section, `Updated ${section} settings`);
  return json({ [section]: data });
});
