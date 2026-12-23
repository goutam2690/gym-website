import { ActivityLog } from '../models/index.js';

/** Record an admin action. Logging must never break the action itself. */
export async function logActivity(admin, action, entity, entityId, summary = '') {
  try {
    await ActivityLog.create({
      admin: admin?.id,
      adminName: admin?.name || 'System',
      action,
      entity,
      entityId: entityId ? String(entityId) : undefined,
      summary: String(summary).slice(0, 300),
    });
  } catch (error) {
    console.error('[activity]', error);
  }
}
