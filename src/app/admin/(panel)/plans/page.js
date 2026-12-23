import { PlansView } from '@/components/admin/views/CollectionViews';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Plans' };

export default async function Page() {
  await requirePage('plans');
  return <PlansView />;
}
