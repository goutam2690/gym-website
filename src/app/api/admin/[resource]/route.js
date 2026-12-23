import { logActivity } from '@/lib/activity';
import { ApiError, adminRoute, assertCan, json, readJson } from '@/lib/api';
import { runList } from '@/lib/queries';
import { getResource } from '@/lib/resources';

export const GET = adminRoute(null, async (req, { params, admin }) => {
  const resource = getResource(params.resource);
  assertCan(admin, resource.read);
  const query = new URL(req.url).searchParams;
  const result = await runList(await resource.list(query), query);
  if (resource.decorate) result.items = await resource.decorate(result.items);
  return json(result);
});

export const POST = adminRoute(null, async (req, { params, admin }) => {
  const resource = getResource(params.resource);
  if (resource.readOnly || resource.noCreate) throw new ApiError(405, 'Not allowed.');
  assertCan(admin, resource.write);
  let data = resource.schema.parse(await readJson(req));
  if (resource.beforeSave) data = await resource.beforeSave(data, null, admin);
  const doc = await resource.Model.create(data);
  await logActivity(admin, 'create', params.resource, doc._id, `Added ${resource.label(doc)}`);
  return json({ id: String(doc._id), item: { ...doc.toObject(), passwordHash: undefined } }, 201);
});
