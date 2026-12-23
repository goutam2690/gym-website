'use client';

import clsx from 'clsx';
import { CircleCheck, Star } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { api } from '@/lib/client-api';

/** Posts a form as JSON and tracks pending / done / error state. */
function usePublicForm(path) {
  const [state, setState] = useState({ status: 'idle', error: '', fields: {} });
  const submit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setState({ status: 'sending', error: '', fields: {} });
    try {
      await api(path, { method: 'POST', body });
      setState({ status: 'done', error: '', fields: {} });
    } catch (error) {
      setState({ status: 'idle', error: error.message, fields: error.fields || {} });
    }
  };
  return { ...state, submit, reset: () => setState({ status: 'idle', error: '', fields: {} }) };
}

const Done = ({ title, text, onReset, again }) => (
  <div role="status" className="border border-line bg-coal p-8">
    <CircleCheck className="size-8 text-good" aria-hidden />
    <h3 className="display mt-4 text-2xl">{title}</h3>
    <p className="mt-2 text-ash">{text}</p>
    <Button variant="dark" className="mt-6" onClick={onReset}>{again}</Button>
  </div>
);
const FormError = ({ children }) => children ? <p role="alert" className="border-l-2 border-bad bg-bad/10 px-4 py-3 text-sm">{children}</p> : null;

export function ContactForm() {
  const form = usePublicForm('/api/contact');
  if (form.status === 'done') return <Done title="Message received" text="We will call or email you back during opening hours." onReset={form.reset} again="Send another message" />;
  return (
    <form onSubmit={form.submit} noValidate className="grid gap-5 sm:grid-cols-2">
      <Field label="Name" error={form.fields.name} className="sm:col-span-2">{(p) => <input {...p} name="name" autoComplete="name" className="input" />}</Field>
      <Field label="Email" error={form.fields.email}>{(p) => <input {...p} name="email" type="email" autoComplete="email" className="input" />}</Field>
      <Field label="Phone number" error={form.fields.phone}>{(p) => <input {...p} name="phone" type="tel" autoComplete="tel" className="input" />}</Field>
      <Field label="Message" error={form.fields.message} className="sm:col-span-2">{(p) => <textarea {...p} name="message" rows={5} maxLength={2000} className="input" />}</Field>
      <div className="grid gap-4 sm:col-span-2">
        <FormError>{form.error}</FormError>
        <Button type="submit" size="lg" loading={form.status === 'sending'} className="justify-self-start">Send message</Button>
      </div>
    </form>
  );
}

export function ReviewForm() {
  const form = usePublicForm('/api/reviews');
  const [rating, setRating] = useState(0);
  if (form.status === 'done') return <Done title="Thanks for the review" text="It will appear here once our team has approved it." onReset={() => { setRating(0); form.reset(); }} again="Write another review" />;
  return (
    <form onSubmit={form.submit} noValidate className="grid gap-5">
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Your rating</legend>
        <div className="flex">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer p-1.5 has-focus-visible:outline-2 has-focus-visible:outline-ember">
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
              <Star className={clsx('size-7 transition-colors', n <= rating ? 'fill-ember text-ember' : 'text-ash')} aria-hidden />
              <span className="sr-only">{n} {n === 1 ? 'star' : 'stars'}</span>
            </label>
          ))}
        </div>
        {form.fields.rating && <p className="text-sm text-bad">Choose a rating</p>}
      </fieldset>
      <Field label="Name" error={form.fields.name}>{(p) => <input {...p} name="name" autoComplete="name" className="input" />}</Field>
      <Field label="Your review" error={form.fields.text}>{(p) => <textarea {...p} name="text" rows={5} maxLength={1000} className="input" />}</Field>
      {!Object.keys(form.fields).length && <FormError>{form.error}</FormError>}
      <Button type="submit" size="lg" loading={form.status === 'sending'} className="justify-self-start">Submit review</Button>
    </form>
  );
}
