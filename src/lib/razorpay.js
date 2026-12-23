import crypto from 'node:crypto';
import { ApiError } from './errors.js';

// Overridable only so the test suite can point at a fake gateway.
const baseUrl = () => process.env.RAZORPAY_API_BASE || 'https://api.razorpay.com/v1';

export const razorpayConfigured = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

/** `definite` is true when Razorpay answered with a refusal, false when the outcome is unknown. */
export class RazorpayError extends ApiError {
  constructor(message, definite) {
    super(502, message);
    this.definite = definite;
  }
}

async function call(method, path, body, headers = {}) {
  if (!razorpayConfigured()) throw new ApiError(503, 'Online payment is not set up yet. Please contact the gym to join.');
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  let res;
  let data;
  try {
    res = await fetch(baseUrl() + path, {
      method,
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json', ...headers },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    });
    data = await res.json();
  } catch (error) {
    console.error('[razorpay]', method, path, error.message);
    throw new RazorpayError('Could not reach the payment gateway. Please try again.', false);
  }
  if (!res.ok) {
    console.error('[razorpay]', method, path, res.status, data?.error?.description);
    throw new RazorpayError(data?.error?.description || 'The payment gateway refused the request.', res.status < 500);
  }
  return data;
}

export const razorpay = {
  createOrder: (body) => call('POST', '/orders', body),
  orderPayments: (orderId) => call('GET', `/orders/${orderId}/payments`),
  payment: (id) => call('GET', `/payments/${id}`),
  capture: (id, amount, currency) => call('POST', `/payments/${id}/capture`, { amount, currency }),
  // The idempotency key makes a retried refund return the first one instead of paying twice.
  refund: (id, body, key) => call('POST', `/payments/${id}/refund`, body, { 'X-Refund-Idempotency': key }),
  refunds: (paymentId) => call('GET', `/payments/${paymentId}/refunds`),
};

function signatureMatches(payload, signature, secret) {
  if (!secret || typeof signature !== 'string') return false;
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(payload).digest('hex'));
  const given = Buffer.from(signature);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

export const verifyPaymentSignature = (orderId, paymentId, signature) =>
  signatureMatches(`${orderId}|${paymentId}`, signature, process.env.RAZORPAY_KEY_SECRET);
export const verifyWebhookSignature = (rawBody, signature) =>
  signatureMatches(rawBody, signature, process.env.RAZORPAY_WEBHOOK_SECRET);
