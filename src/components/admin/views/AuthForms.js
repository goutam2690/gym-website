'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { api } from '@/lib/client-api';

function AuthForm({ path, fields, submitLabel, extra = {}, onDone, children }) {
  const [state, setState] = useState({ busy: false, error: '', fields: {} });
  const submit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    setState({ busy: true, error: '', fields: {} });
    try {
      await api(path, { method: 'POST', body: { ...Object.fromEntries(new FormData(form)), ...extra } });
      form.reset();
      setState({ busy: false, error: '', fields: {} });
      onDone();
    } catch (error) {
      setState({ busy: false, error: error.message, fields: error.fields || {} });
    }
  };
  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      {fields.map(({ name, label, hint, ...props }) => (
        <Field key={name} label={label} hint={hint} error={state.fields[name]}>{(p) => <input {...p} name={name} className="input" {...props} />}</Field>
      ))}
      {state.error && !Object.keys(state.fields).length && <p role="alert" className="border-l-2 border-bad bg-bad/10 px-4 py-3 text-sm">{state.error}</p>}
      <Button type="submit" size="lg" loading={state.busy}>{submitLabel}</Button>
      {children}
    </form>
  );
}
const quiet = 'justify-self-start text-sm text-ash underline underline-offset-4 hover:text-chalk';
const newPassword = { name: 'password', label: 'New password', type: 'password', autoComplete: 'new-password', hint: 'At least 10 characters' };

export function LoginForm() {
  const router = useRouter();
  return (
    <AuthForm path="/api/admin/auth/login" submitLabel="Sign in" onDone={() => { router.replace('/admin'); router.refresh(); }}
      fields={[{ name: 'email', label: 'Email', type: 'email', autoComplete: 'username' }, { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' }]}>
      <Link href="/admin/forgot" className={quiet}>Forgot your password?</Link>
    </AuthForm>
  );
}

export function ForgotForm() {
  const [done, setDone] = useState(false);
  if (done) return <div role="status" className="grid gap-5"><p className="leading-relaxed">If that email belongs to an admin account, a reset link is on its way. It works for 30 minutes.</p><Link href="/admin/login" className={quiet}>Back to sign in</Link></div>;
  return (
    <AuthForm path="/api/admin/auth/forgot" submitLabel="Send reset link" onDone={() => setDone(true)} fields={[{ name: 'email', label: 'Email', type: 'email', autoComplete: 'username' }]}>
      <Link href="/admin/login" className={quiet}>Back to sign in</Link>
    </AuthForm>
  );
}

export function ResetForm({ token }) {
  const [done, setDone] = useState(false);
  if (done) return <div role="status" className="grid gap-5"><p>Your password has been changed.</p><Link href="/admin/login" className={quiet}>Sign in</Link></div>;
  return <AuthForm path="/api/admin/auth/reset" submitLabel="Change password" extra={{ token }} onDone={() => setDone(true)} fields={[newPassword]} />;
}

export function PasswordForm() {
  const [done, setDone] = useState(false);
  return (
    <>
      {done && <p role="status" className="mb-5 border-l-2 border-good bg-good/10 px-4 py-3 text-sm">Password changed. Your other sessions have been signed out.</p>}
      <AuthForm path="/api/admin/auth/password" submitLabel="Change password" onDone={() => setDone(true)}
        fields={[{ name: 'current', label: 'Current password', type: 'password', autoComplete: 'current-password' }, newPassword]} />
    </>
  );
}
