import { PurchasesView } from '@/components/admin/views/PurchasesView';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Memberships' };

export default async function Page() {
  await requirePage('purchases.read');
  return <PurchasesView />;
}
