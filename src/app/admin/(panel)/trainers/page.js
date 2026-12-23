import { TrainersView } from '@/components/admin/views/CollectionViews';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Trainers' };

export default async function Page() {
  await requirePage('content');
  return <TrainersView />;
}
