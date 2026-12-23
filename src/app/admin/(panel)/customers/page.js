import { CustomersView } from '@/components/admin/views/CustomersView';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Customers' };

export default async function Page() {
  await requirePage('customers.read');
  return <CustomersView />;
}
