import { PasswordForm } from '@/components/admin/views/AuthForms';
import { PageHeader, Panel } from '@/components/admin/Bits';
import { requirePage } from '@/lib/require-page';

export const metadata = { title: 'Your account' };

export default async function AccountPage() {
  const admin = await requirePage();
  return (
    <>
      <PageHeader title="Your account" />
      <Panel title="Change password" className="max-w-lg"><p className="mb-6 text-ash">Signed in as {admin.email}</p><PasswordForm /></Panel>
    </>
  );
}
