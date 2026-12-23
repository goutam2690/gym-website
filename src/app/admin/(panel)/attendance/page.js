import { AttendanceView } from '@/components/admin/views/AttendanceView';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Attendance' };

export default async function Page() {
  await requirePage('attendance');
  return <AttendanceView />;
}
