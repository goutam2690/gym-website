import { PaymentsView } from '@/components/admin/views/PaymentsView';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Payments' };

export default async function Page() {
  await requirePage('finance.read');
  return <PaymentsView />;
}
