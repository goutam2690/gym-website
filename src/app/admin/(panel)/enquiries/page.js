import { EnquiriesView } from '@/components/admin/views/EnquiriesView';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Enquiries' };

export default async function Page() {
  await requirePage('enquiries');
  return <EnquiriesView />;
}
