import { adminRoute, json } from '@/lib/api';
import { buildReport, reportRange } from '@/lib/reports';

export const GET = adminRoute('reports', async (req) => json(await buildReport(reportRange(new URL(req.url).searchParams))));
