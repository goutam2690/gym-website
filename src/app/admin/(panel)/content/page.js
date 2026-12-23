import { ContentView } from '@/components/admin/views/ContentView';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Website content' };

export default async function Page() {
  await requirePage('settings');
  return <ContentView />;
}
