import { ReportsView } from '@/components/admin/views/ReportsView';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Reports' };

export default async function Page() {
  await requirePage('reports');
  return <ReportsView />;
}
