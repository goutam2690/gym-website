import { ResetForm } from '@/components/admin/views/AuthForms';

export const metadata = { title: 'New password' };

export default async function ResetPage({ searchParams }) {
  const { token = '' } = await searchParams;
  return <><h1 className="display mb-7 text-2xl">Choose a new password</h1><ResetForm token={String(token)} /></>;
}
