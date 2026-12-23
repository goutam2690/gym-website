import { DashboardView } from '@/components/admin/views/DashboardView';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Dashboard' };

export default async function Page() {
  await requirePage('dashboard');
  return <DashboardView />;
}
