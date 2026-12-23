import { adminRoute, json } from '@/lib/api';
import { can } from '@/lib/permissions';
import { buildDashboard } from '@/lib/reports';

export const GET = adminRoute('dashboard', async (_req, { admin }) =>
  json(await buildDashboard({ withFinance: can(admin, 'finance.read') }))
);
