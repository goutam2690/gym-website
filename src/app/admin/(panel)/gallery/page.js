import { GalleryView } from '@/components/admin/views/CollectionViews';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Gallery' };

export default async function Page() {
  await requirePage('content');
  return <GalleryView />;
}
