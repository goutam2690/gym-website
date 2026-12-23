import { logActivity } from '@/lib/activity';
import { ApiError, adminRoute, assertCan, json, readJson } from '@/lib/api';
import { getResource } from '@/lib/resources';

async function load(params, admin, action) {
  const resource = getResource(params.resource);
  if (resource.readOnly) throw new ApiError(405, 'Not allowed.');
  assertCan(admin, resource[action]);
  const doc = await resource.Model.findById(params.id);
  if (!doc) throw new ApiError(404, 'This record no longer exists.');
  return { resource, doc, before: doc.toObject() };
}

export const PATCH = adminRoute(null, async (req, { params, admin }) => {
  const { resource, doc, before } = await load(params, admin, 'write');
  const body = await readJson(req);
  const parsed = resource.schema.partial().parse(body);
  // Zod fills defaults even for absent keys; keep only what was sent so a partial update stays partial.
  let data = Object.fromEntries(Object.entries(parsed).filter(([key]) => Object.hasOwn(body, key)));
  if (resource.beforeSave) data = await resource.beforeSave(data, before, admin);
  doc.set(data);
  await doc.save();
  await resource.afterChange?.(before, doc.toObject());
  await logActivity(admin, 'update', params.resource, doc._id, `Updated ${resource.label(doc)}`);
  return json({ id: String(doc._id) });
});

export const DELETE = adminRoute(null, async (_req, { params, admin }) => {
  const { resource, doc, before } = await load(params, admin, 'remove');
  await resource.beforeRemove?.(doc, admin);
  await doc.deleteOne();
  await resource.afterRemove?.(doc);
  await resource.afterChange?.(before, null);
  await logActivity(admin, 'delete', params.resource, doc._id, `Deleted ${resource.label(doc)}`);
  return json({ ok: true });
});
