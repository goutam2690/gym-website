import { StaffView } from '@/components/admin/views/CollectionViews';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Staff accounts' };

export default async function Page() {
  await requirePage('staff');
  return <StaffView />;
}
