import { Schema, defineModel } from './helpers.js';

/** Fixed-window counters shared by every server instance; Mongo removes them on expiry. */
const rateLimit = new Schema({ _id: String, count: { type: Number, default: 0 }, expiresAt: Date });
rateLimit.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/** Webhook deliveries already handled, kept 30 days. */
const webhookEvent = new Schema({ _id: String, event: String, createdAt: { type: Date, default: Date.now } });
webhookEvent.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

const counter = new Schema({ _id: String, seq: { type: Number, default: 0 } });

export const RateLimit = defineModel('RateLimit', rateLimit);
export const WebhookEvent = defineModel('WebhookEvent', webhookEvent);
export const Counter = defineModel('Counter', counter);
