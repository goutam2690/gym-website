import { LoginForm } from '@/components/admin/views/AuthForms';

export const metadata = { title: 'Sign in' };

export default function LoginPage() {
  return <><h1 className="display mb-7 text-2xl">Admin sign in</h1><LoginForm /></>;
}
