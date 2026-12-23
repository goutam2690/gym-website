import { adminRoute, json } from '@/lib/api';
import { refundsQuery, runList } from '@/lib/queries';

export const GET = adminRoute('finance.read', async (req) => {
  const query = new URL(req.url).searchParams;
  return json(await runList(await refundsQuery(query), query));
});
