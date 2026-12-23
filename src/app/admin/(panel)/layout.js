import { AdminShell } from '@/components/admin/Shell';
import { requirePage } from '@/lib/require-page';
import { getSettings } from '@/lib/settings';

export default async function PanelLayout({ children }) {
  const [admin, { general }] = await Promise.all([requirePage(), getSettings()]);
  return <AdminShell admin={admin} siteName={general.siteName}>{children}</AdminShell>;
}
