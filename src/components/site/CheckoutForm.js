'use client';

import { ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Script from 'next/script';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { api } from '@/lib/client-api';
import { durationLabel } from '@/lib/membership';
import { formatINR } from '@/lib/money';
import { LoadedBar, platesFor } from './LoadedBar';

const EMPTY = { name: '', email: '', phone: '', age: '', gender: '' };

export function CheckoutForm({ plan, initialPricing, couponsEnabled, contact }) {
  const router = useRouter();
  const checkoutKey = useRef(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | ordering | paying | verifying
  const [pricing, setPricing] = useState(initialPricing);
  const [coupon, setCoupon] = useState({ input: '', error: '', busy: false });
  const [scriptFailed, setScriptFailed] = useState(false);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors(({ [key]: _cleared, ...rest }) => rest);
  };

  async function applyCoupon(code) {
    setCoupon((c) => ({ ...c, busy: true, error: '' }));
    try {
      const quote = await api('/api/checkout/quote', { method: 'POST', body: { planId: plan._id, couponCode: code } });
      setPricing(quote.pricing);
      setCoupon({ input: '', error: '', busy: false });
    } catch (error) {
      setCoupon((c) => ({ ...c, busy: false, error: error.message }));
    }
  }

  async function verify(response, token) {
    setPhase('verifying');
    try {
      await api('/api/checkout/verify', {
        method: 'POST',
        body: {
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        },
      });
    } catch (error) {
      if (error.status === 400) {
        setPhase('idle');
        setNotice(error.message);
        return;
      }
      // Connection dropped after paying: the confirmation page asks the server for the real status.
    }
    router.push(`/purchase/${token}`);
  }

  async function pay(e) {
    e.preventDefault();
    setNotice('');
    setErrors({});
    if (!window.Razorpay) {
      setNotice('The secure payment window has not loaded. Check your connection, turn off any ad blocker, and reload the page.');
      return;
    }
    setPhase('ordering');
    checkoutKey.current ??= crypto.randomUUID();
    let order;
    try {
      order = await api('/api/checkout/order', {
        method: 'POST',
        body: { ...form, planId: plan._id, couponCode: pricing.couponCode, checkoutKey: checkoutKey.current },
      });
    } catch (error) {
      setPhase('idle');
      setErrors(error.fields || {});
      setNotice(Object.keys(error.fields || {}).some((k) => k in EMPTY) ? 'Please check the highlighted details.' : error.message);
      return;
    }
    if (order.alreadyPaid) return router.push(`/purchase/${order.token}`);

    let failure = '';
    const abandon = () =>
      api('/api/checkout/abandon', {
        method: 'POST',
        body: { token: order.token, outcome: failure ? 'failed' : 'cancelled', reason: failure },
      }).catch(() => {});

    const checkout = new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: order.siteName,
      description: `${order.planName} membership`,
      prefill: { name: form.name, email: form.email, contact: form.phone },
      theme: { color: '#ff5a1f' },
      handler: (response) => verify(response, order.token),
      modal: {
        ondismiss: () => {
          abandon();
          setPhase('idle');
          setNotice(failure ? `Payment failed: ${failure} You have not been signed up. You can try again.` : 'Payment was cancelled. Your details are still here if you want to try again.');
        },
      },
    });
    checkout.on('payment.failed', ({ error }) => {
      failure = error?.description || 'The bank declined the payment.';
    });
    setPhase('paying');
    checkout.open();
  }

  const input = (key, label, props = {}, className) => (
    <Field label={label} error={errors[key]} className={className}>
      {(p) => <input {...p} className="input" value={form[key]} onChange={set(key)} {...props} />}
    </Field>
  );
  const line = (label, value, className = '') => (
    <div className={`flex justify-between gap-6 ${className}`}><dt>{label}</dt><dd className="tabular-nums">{value}</dd></div>
  );
  const planDiscount = pricing.originalPrice - pricing.planPrice;

  return (
    <div className="mt-12 grid items-start gap-12 lg:grid-cols-[1.3fr_1fr] lg:gap-20">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" onError={() => setScriptFailed(true)} />
      <form id="checkout" onSubmit={pay} noValidate className="grid gap-5 sm:grid-cols-2">
        <h2 className="text-xl font-semibold sm:col-span-2">Your details</h2>
        {input('name', 'Full name', { autoComplete: 'name' }, 'sm:col-span-2')}
        {input('email', 'Email address', { type: 'email', autoComplete: 'email' })}
        {input('phone', 'Mobile number', { type: 'tel', autoComplete: 'tel', inputMode: 'tel' })}
        {input('age', 'Age (optional)', { type: 'number', min: 12, max: 100, inputMode: 'numeric' })}
        <Field label="Gender (optional)" error={errors.gender}>
          {(p) => (
            <select {...p} className="input" value={form.gender} onChange={set('gender')}>
              <option value="">Prefer not to say</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="other">Other</option>
            </select>
          )}
        </Field>
        <p className="text-sm text-ash sm:col-span-2">We send your confirmation and invoice to this email and mobile number.</p>
      </form>

      <aside aria-label="Order summary" className="border border-line bg-coal p-7 lg:sticky lg:top-28">
        <div className="flex items-start justify-between gap-6">
          <div>
            <h2 className="display text-2xl">{plan.name}</h2>
            <p className="mt-1 text-ash">{durationLabel(plan.durationValue, plan.durationUnit)}</p>
          </div>
          <LoadedBar plates={platesFor(plan)} className="h-8 w-auto" />
        </div>
        <Link href="/memberships" className="mt-3 inline-block text-sm underline decoration-ember underline-offset-4 hover:text-ember">Change plan</Link>

        <dl className="mt-7 grid gap-3 border-t border-line pt-6">
          {line('Plan price', formatINR(pricing.originalPrice))}
          {planDiscount > 0 && line('Plan discount', `- ${formatINR(planDiscount)}`, 'text-good')}
          {pricing.couponDiscount > 0 && line(`Coupon ${pricing.couponCode}`, `- ${formatINR(pricing.couponDiscount)}`, 'text-good')}
          {pricing.taxRate > 0 && line(`${pricing.taxLabel} ${pricing.taxRate}%${pricing.taxInclusive ? ' (included)' : ''}`, formatINR(pricing.taxAmount), 'text-ash')}
          <div className="mt-2 flex items-baseline justify-between gap-6 border-t border-line pt-5">
            <dt className="font-semibold">Total to pay</dt>
            <dd className="display text-3xl tabular-nums" aria-live="polite">{formatINR(pricing.total)}</dd>
          </div>
        </dl>

        {couponsEnabled && (pricing.couponCode ? (
          <p className="mt-5 flex items-center justify-between gap-4 text-sm">
            <span>Coupon <strong>{pricing.couponCode}</strong> applied</span>
            <button type="button" className="underline underline-offset-4 hover:text-ember" onClick={() => setPricing(initialPricing)}>Remove</button>
          </p>
        ) : (
          <form className="mt-6 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (coupon.input.trim()) applyCoupon(coupon.input); }}>
            <Field label="Coupon code" className="flex-1">
              {(p) => <input {...p} aria-invalid={coupon.error ? true : undefined} className="input uppercase" autoComplete="off" value={coupon.input} onChange={(e) => setCoupon({ input: e.target.value, error: '', busy: false })} />}
            </Field>
            <Button type="submit" variant="dark" className="min-h-[3.125rem]" loading={coupon.busy}>Apply</Button>
          </form>
        ))}
        {coupon.error && <p role="alert" className="mt-2 text-sm text-bad">{coupon.error}</p>}

        {(notice || scriptFailed) && (
          <p role="alert" className="mt-6 border-l-2 border-warn bg-warn/10 px-4 py-3 text-sm">
            {notice || 'The payment window could not load. Check your connection and reload the page.'}
            {contact.phone && <> Need help? Call {contact.phone}.</>}
          </p>
        )}
        <Button type="submit" form="checkout" size="lg" className="mt-6 w-full" loading={phase !== 'idle'}>
          {phase === 'verifying' ? 'Confirming payment' : phase === 'paying' ? 'Waiting for payment' : `Pay ${formatINR(pricing.total)}`}
        </Button>
        <p className="mt-4 flex items-center gap-2 text-sm text-ash"><ShieldCheck className="size-4 shrink-0" aria-hidden />Payment is handled by Razorpay. We never see your card details.</p>
      </aside>
    </div>
  );
}
