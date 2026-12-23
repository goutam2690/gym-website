import { ForgotForm } from '@/components/admin/views/AuthForms';

export const metadata = { title: 'Reset password' };

export default function ForgotPage() {
  return <><h1 className="display mb-7 text-2xl">Reset your password</h1><ForgotForm /></>;
}
