import PDFDocument from 'pdfkit';
import { formatDate } from './dates.js';
import { durationLabel } from './membership.js';

// The built-in PDF fonts have no rupee sign.
const inr = (n) => `INR ${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function invoicePdf({ payment, purchase, settings }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: `Invoice ${payment.invoiceNumber}` } });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const { general, contact, business } = settings;
    const { pricing, customerSnapshot: buyer, planSnapshot: plan } = payment;
    const right = 545;
    const muted = '#666666';

    doc.rect(0, 0, 595, 8).fill('#ff5a1f');
    doc.fillColor('#111').font('Helvetica-Bold').fontSize(22).text(general.siteName.toUpperCase(), 50, 48, { width: 280 });
    doc.font('Helvetica').fontSize(9).fillColor(muted);
    [business.legalName, contact.address, contact.phone, contact.email, business.taxId && `${business.taxLabel} no: ${business.taxId}`]
      .filter(Boolean)
      .forEach((line) => doc.text(line, { width: 260 }));

    doc.font('Helvetica-Bold').fontSize(14).fillColor('#111').text(pricing.taxRate ? 'TAX INVOICE' : 'INVOICE', 345, 50, { width: 200, align: 'right' });
    doc.font('Helvetica').fontSize(9).fillColor(muted);
    doc.text(payment.invoiceNumber, 345, 72, { width: 200, align: 'right' });
    doc.text(`Date: ${formatDate(payment.paidAt)}`, { width: 200, align: 'right' });

    doc.font('Helvetica-Bold').fontSize(9).fillColor(muted).text('Billed to', 50, 175);
    doc.fontSize(11).fillColor('#111').text(buyer.name);
    doc.font('Helvetica').fontSize(9).fillColor(muted).text([buyer.email, buyer.phone].filter(Boolean).join('\n'));

    let y = 255;
    const rule = () => doc.moveTo(50, y).lineTo(right, y).strokeColor('#dddddd').lineWidth(1).stroke();
    doc.font('Helvetica-Bold').fontSize(9).fillColor(muted).text('Description', 50, y).text('Amount', 400, y, { width: 145, align: 'right' });
    y += 16;
    rule();
    y += 12;
    doc.fontSize(11).fillColor('#111').text(`${plan.name} membership`, 50, y, { width: 330 });
    doc.font('Helvetica').text(inr(pricing.planPrice), 400, y, { width: 145, align: 'right' });
    y = Math.max(doc.y, y + 14) + 2;
    doc.fontSize(9).fillColor(muted).text(
      `${durationLabel(plan.durationValue, plan.durationUnit)}, valid ${formatDate(purchase.startDate)} to ${formatDate(purchase.endDate)}`, 50, y
    );
    y += 26;
    rule();
    y += 12;

    const row = (label, value, bold) => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 12 : 10).fillColor(bold ? '#111' : muted);
      doc.text(label, 260, y, { width: 150 }).text(value, 400, y, { width: 145, align: 'right' });
      y += bold ? 22 : 18;
    };
    if (pricing.couponDiscount) row(`Coupon ${pricing.couponCode}`, `- ${inr(pricing.couponDiscount)}`);
    if (pricing.taxRate) {
      row('Taxable amount', inr(pricing.taxableAmount));
      row(`${pricing.taxLabel} ${pricing.taxRate}%${pricing.taxInclusive ? ' (included)' : ''}`, inr(pricing.taxAmount));
    }
    row('Total paid', inr(payment.amount), true);
    if (['refunded', 'partially_refunded'].includes(payment.status)) row('Refunded', `- ${inr(payment.refundedAmount)}`);

    doc.font('Helvetica').fontSize(9).fillColor(muted).text(
      [`Payment method: ${payment.method || 'online'}`, `Transaction ID: ${payment.razorpayPaymentId || payment.invoiceNumber}`].join('\n'), 50, y + 20
    );
    doc.text('This is a computer-generated invoice and needs no signature.', 50, 760, { width: 495, align: 'center' });
    doc.end();
  });
}
