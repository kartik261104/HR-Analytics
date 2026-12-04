import crypto from 'node:crypto';
import { auditRepository } from '../repositories/auditRepository.js';
import { formatISTTimestamp } from '../utils/time.js';

export const auditService = {
  async log({ tenantId, actorUser = null, actorName, actorRole, action, target, outcome, details }) {
    const event = {
      id: `aud_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      tenantId,
      timestamp: formatISTTimestamp(),
      actorUserId: actorUser?.id ?? null,
      actorName: actorUser?.name ?? actorName ?? 'System',
      actorRole: actorUser?.role ?? actorRole ?? 'System',
      action,
      target,
      outcome,
      details,
    };
    return auditRepository.create(event);
  },
};
