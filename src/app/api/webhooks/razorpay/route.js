import { after } from 'next/server';
import { settleGatewayPayment } from '@/lib/fulfilment';
import { connectDB } from '@/lib/db';
import { notifyPurchase } from '@/lib/notifications';
import { verifyWebhookSignature } from '@/lib/razorpay';
import { handleRefundEvent } from '@/lib/refunds';
import { Payment, WebhookEvent } from '@/models';

async function handle({ event, payload }) {
  if (event?.startsWith('refund.')) return handleRefundEvent(payload.refund.entity);
  if (!['payment.authorized', 'payment.captured', 'payment.failed', 'order.paid'].includes(event)) return;

  const gateway = payload.payment?.entity;
  const payment = gateway?.order_id && (await Payment.findOne({ razorpayOrderId: gateway.order_id }));
  if (!payment) return; // another product on the same Razorpay account
  const result = await settleGatewayPayment(payment, gateway);
  if (result.created) after(() => notifyPurchase(result.purchaseId));
}

export async function POST(req) {
  const raw = await req.text(); // the signature covers the exact bytes
  if (!verifyWebhookSignature(raw, req.headers.get('x-razorpay-signature')))
    return Response.json({ error: 'Invalid signature' }, { status: 401 });

  try {
    await connectDB();
    const body = JSON.parse(raw);
    const eventId = req.headers.get('x-razorpay-event-id');
    if (eventId && (await WebhookEvent.exists({ _id: eventId }))) return Response.json({ ok: true, duplicate: true });

    await handle(body);
    // Recorded only after success: a crash above makes Razorpay retry, and every step is idempotent.
    if (eventId) await WebhookEvent.updateOne({ _id: eventId }, { event: body.event }, { upsert: true });
    return Response.json({ ok: true });
  } catch (error) {
    console.error('[webhook]', error);
    // A mismatch (4xx) will never succeed on retry; anything else should be delivered again.
    return Response.json({ error: 'Not processed' }, { status: error.status === 400 ? 200 : 500 });
  }
}
