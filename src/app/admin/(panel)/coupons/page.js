import { CouponsView } from '@/components/admin/views/CollectionViews';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Coupons' };

export default async function Page() {
  await requirePage('coupons');
  return <CouponsView />;
}
