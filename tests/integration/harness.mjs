// Starts the production build against its own throwaway database, a fake Razorpay and a fake SMTP server.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import * as models from '../../src/models/index.js';

export { models };
export const KEY_SECRET = 'test_key_secret';
export const HOOK_SECRET = 'test_hook_secret';
const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');
const id = (prefix) => `${prefix}_${crypto.randomBytes(7).toString('hex')}`;
const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));

function fakeRazorpay() {
  const state = { orders: new Map(), payments: new Map(), refunds: new Map(), refundMode: 'processed', orderDown: false, refundCalls: 0 };
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : {};
      const send = (code, data) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
      const [, kind, key, action] = req.url.split('/');
      if (kind === 'orders' && req.method === 'POST') {
        if (state.orderDown) return send(500, {});
        const order = { id: id('order'), ...body, status: 'created' };
        state.orders.set(order.id, order);
        return send(200, order);
      }
      if (kind === 'orders') return send(200, { items: [...state.payments.values()].filter((p) => p.order_id === key) });
      const payment = state.payments.get(key);
      if (!payment) return send(400, { error: { description: 'The id provided does not exist' } });
      if (!action) return send(200, payment);
      if (action === 'capture') {
        if (payment.status === 'captured') return send(400, { error: { description: 'already captured' } });
        payment.status = 'captured';
        return send(200, payment);
      }
      if (action === 'refunds') return send(200, { items: [...state.refunds.values()].filter((r) => r.payment_id === key) });
      state.refundCalls++;
      if (state.refundMode === 'refuse') return send(400, { error: { description: 'Insufficient balance' } });
      const idem = req.headers['x-refund-idempotency'];
      if (!state.refunds.has(idem)) state.refunds.set(idem, { id: id('rfnd'), payment_id: key, amount: body.amount, notes: body.notes, status: state.refundMode === 'pending' ? 'pending' : 'processed' });
      if (state.refundMode === 'drop') return req.socket.destroy(); // accepted, but the reply is lost
      return send(200, state.refunds.get(idem));
    });
  });
  state.server = server;
  state.pay = (orderId, status = 'captured', extra = {}) => {
    const order = state.orders.get(orderId);
    const payment = { id: id('pay'), order_id: orderId, amount: order.amount, currency: 'INR', status, method: 'upi', created_at: Math.floor(Date.now() / 1000), ...extra };
    state.payments.set(payment.id, payment);
    return payment;
  };
  return state;
}

function fakeSmtp() {
  const mails = [];
  const server = net.createServer((socket) => {
    let data = null;
    let buffer = '';
    socket.write('220 test\r\n');
    socket.on('error', () => {});
    socket.on('data', (chunk) => {
      buffer += chunk;
      let end;
      while ((end = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (data !== null) {
          if (line === '.') { mails.push(data.replace(/=\r\n/g, '').replace(/=3D/g, '=')); data = null; socket.write('250 ok\r\n'); } else data += `${line}\r\n`;
        } else if (/^DATA/i.test(line)) { data = ''; socket.write('354 go\r\n'); } else if (/^QUIT/i.test(line)) socket.end('221 bye\r\n');
        else socket.write('250 ok\r\n');
      }
    });
  });
  return { server, mails };
}

export async function start(name) {
  const base = process.env.TEST_MONGODB_HOST || '127.0.0.1:27017';
  const uri = `mongodb://${base}/gym_test_${name}?replicaSet=rs0`;
  const razorpay = fakeRazorpay();
  const smtp = fakeSmtp();
  const probe = net.createServer();
  const [rzpPort, smtpPort, port] = await Promise.all([listen(razorpay.server), listen(smtp.server), listen(probe)]);
  await new Promise((r) => probe.close(r));

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(models).filter((m) => m?.syncIndexes).map((m) => m.syncIndexes()));

  const url = `http://127.0.0.1:${port}`;
  const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(port), '-H', '127.0.0.1'], {
    env: {
      ...process.env, NODE_ENV: 'production', MONGODB_URI: uri, NEXT_PUBLIC_SITE_URL: url, JWT_SECRET: 'x'.repeat(48),
      RAZORPAY_KEY_ID: 'rzp_test_x', RAZORPAY_KEY_SECRET: KEY_SECRET, RAZORPAY_WEBHOOK_SECRET: HOOK_SECRET, RAZORPAY_API_BASE: `http://127.0.0.1:${rzpPort}`,
      SMTP_HOST: '127.0.0.1', SMTP_PORT: String(smtpPort), SMTP_USER: '', EMAIL_FROM: 'Gym <gym@example.com>', WHATSAPP_TOKEN: '', CLOUDINARY_CLOUD_NAME: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  app.stdout.on('data', (d) => (log += d));
  app.stderr.on('data', (d) => (log += d));
  await waitFor(async () => (await fetch(`${url}/robots.txt`).catch(() => null))?.ok, 30_000);

  let ip = 0;
  /** Returns { status, data, headers }. A fresh IP per call keeps rate limits out of unrelated tests. */
  const call = async (path, { method = 'GET', body, cookie, headers = {}, raw } = {}) => {
    const res = await fetch(url + path, {
      method, redirect: 'manual', body: raw ?? (body && JSON.stringify(body)),
      headers: { 'Content-Type': 'application/json', 'x-real-ip': `10.0.${ip >> 8}.${ip++ & 255}`, ...(cookie && { Cookie: cookie }), ...headers },
    });
    const type = res.headers.get('content-type') || '';
    return { status: res.status, headers: res.headers, data: type.includes('json') ? await res.json() : type.includes('text') ? await res.text() : Buffer.from(await res.arrayBuffer()) };
  };
  return {
    url, razorpay, mails: smtp.mails, call, log: () => log,
    sign: (orderId, paymentId) => hmac(KEY_SECRET, `${orderId}|${paymentId}`),
    webhook: (event, payload, { eventId = id('evt'), secret = HOOK_SECRET } = {}) => {
      const raw = JSON.stringify({ event, payload });
      return call('/api/webhooks/razorpay', { method: 'POST', raw, headers: { 'x-razorpay-signature': hmac(secret, raw), 'x-razorpay-event-id': eventId } });
    },
    admin: async (role) => {
      const email = `${role}@example.com`;
      const password = 'correct-horse-9';
      await models.Admin.create({ name: `Test ${role}`, email, role, passwordHash: await bcrypt.hash(password, 4) });
      const res = await call('/api/admin/auth/login', { method: 'POST', body: { email, password } });
      return res.headers.get('set-cookie').split(';')[0];
    },
    stop: async () => {
      app.kill();
      razorpay.server.closeAllConnections();
      razorpay.server.close();
      smtp.server.close();
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    },
  };
}

export async function waitFor(check, timeout = 8000) {
  const end = Date.now() + timeout;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > end) throw new Error('Timed out waiting for a condition');
    await new Promise((r) => setTimeout(r, 100));
  }
}
