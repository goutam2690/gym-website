import { LogsView } from '@/components/admin/views/CollectionViews';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Activity log' };

export default async function Page() {
  await requirePage('logs');
  return <LogsView />;
}
