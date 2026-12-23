import { Schema, ObjectId, defineModel } from './helpers.js';

const schema = new Schema(
  {
    admin: { type: ObjectId, ref: 'Admin' },
    adminName: { type: String, default: 'System' },
    action: { type: String, required: true },
    entity: { type: String, required: true },
    entityId: String,
    summary: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
schema.index({ createdAt: -1 });

export default defineModel('ActivityLog', schema);
