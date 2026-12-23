import { FaqsView } from '@/components/admin/views/CollectionViews';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'FAQs' };

export default async function Page() {
  await requirePage('content');
  return <FaqsView />;
}
