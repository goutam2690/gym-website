import nodemailer from 'nodemailer';

export const emailConfigured = () => Boolean(process.env.SMTP_HOST && process.env.EMAIL_FROM);
const escape = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

let transport;
export async function sendEmail(message) {
  if (!emailConfigured()) return { status: 'skipped', detail: 'SMTP is not configured' };
  const port = Number(process.env.SMTP_PORT || 587);
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    connectionTimeout: 10_000,
  });
  try {
    await transport.sendMail({ from: process.env.EMAIL_FROM, ...message });
    return { status: 'sent' };
  } catch (error) {
    console.error('[email]', error.message);
    return { status: 'failed', detail: error.message.slice(0, 200) };
  }
}

/** `rows` is [[label, value]]; everything is escaped here. */
export function emailLayout({ siteName, heading, intro, rows = [], button, footer }) {
  return `<!doctype html><html><body style="margin:0;background:#f3f3f3;font-family:Arial,Helvetica,sans-serif;color:#171717">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff">
<tr><td style="background:#0d0d0d;border-top:6px solid #ff5a1f;color:#fff;padding:24px 32px;font-size:20px;font-weight:bold">${escape(siteName)}</td></tr>
<tr><td style="padding:32px"><h1 style="margin:0 0 12px;font-size:24px">${escape(heading)}</h1>
<p style="margin:0 0 24px;line-height:1.6;color:#444">${escape(intro)}</p>
${rows.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows
    .map(([k, v]) => `<tr><td style="padding:10px 0;border-top:1px solid #eee;color:#666">${escape(k)}</td><td align="right" style="padding:10px 0;border-top:1px solid #eee;font-weight:bold">${escape(v)}</td></tr>`)
    .join('')}</table>` : ''}
${button ? `<p style="margin:28px 0 0"><a href="${escape(button.url)}" style="display:inline-block;background:#ff5a1f;color:#0d0d0d;font-weight:bold;text-decoration:none;padding:14px 24px">${escape(button.label)}</a></p>` : ''}
</td></tr><tr><td style="padding:20px 32px;background:#fafafa;color:#666;font-size:13px;line-height:1.6">${escape(footer)}</td></tr>
</table></td></tr></table></body></html>`;
}
