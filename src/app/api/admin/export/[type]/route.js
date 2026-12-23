import { logActivity } from '@/lib/activity';
import { ApiError, adminRoute, assertCan } from '@/lib/api';
import { dayKey } from '@/lib/dates';
import { EXPORTS, toCsv, toXlsx } from '@/lib/export';

export const GET = adminRoute(null, async (req, { params, admin }) => {
  if (!Object.hasOwn(EXPORTS, params.type)) throw new ApiError(404, 'Not found.');
  const { permission, columns, rows } = EXPORTS[params.type];
  assertCan(admin, permission);
  const query = new URL(req.url).searchParams;
  const xlsx = query.get('format') === 'xlsx';
  const data = await rows(query);
  await logActivity(admin, 'export', params.type, null, `Exported ${data.length} rows (${xlsx ? 'Excel' : 'CSV'})`);
  return new Response(xlsx ? await toXlsx(columns, data, params.type) : toCsv(columns, data), {
    headers: {
      'Content-Type': xlsx ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${params.type}-${dayKey()}.${xlsx ? 'xlsx' : 'csv'}"`,
      'Cache-Control': 'private, no-store',
    },
  });
});
