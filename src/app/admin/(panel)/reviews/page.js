import { ReviewsView } from '@/components/admin/views/CollectionViews';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Reviews' };

export default async function Page() {
  await requirePage('reviews');
  return <ReviewsView />;
}
