export const whatsappConfigured = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);

/** Sends an approved template through the Meta Cloud API. `params` fill {{1}}, {{2}}... in order. */
export async function sendWhatsAppTemplate(phone, params) {
  if (!whatsappConfigured()) return { status: 'skipped', detail: 'WhatsApp is not configured' };
  const version = process.env.WHATSAPP_API_VERSION || 'v23.0';
  try {
    const res = await fetch(`https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: phone.replace(/\D/g, ''),
        type: 'template',
        template: {
          name: process.env.WHATSAPP_TEMPLATE_NAME || 'membership_confirmation',
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG || 'en' },
          components: [{ type: 'body', parameters: params.map((value) => ({ type: 'text', text: String(value) })) }],
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
    return { status: 'sent', detail: data?.messages?.[0]?.id };
  } catch (error) {
    console.error('[whatsapp]', error.message);
    return { status: 'failed', detail: error.message.slice(0, 200) };
  }
}
