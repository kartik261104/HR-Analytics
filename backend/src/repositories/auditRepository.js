import { env } from '../config/env.js';
import { AuditEvent } from '../models/AuditEvent.js';
import { memoryStore } from './memoryStore.js';

function clean(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj._id;
  delete obj.__v;
  return obj;
}

export const auditRepository = {
  async create(eventPayload) {
    if (env.storageMode === 'memory') {
      const item = { ...eventPayload, createdAt: new Date() };
      memoryStore.auditEvents.unshift(item);
      return clean(item);
    }
    const doc = await AuditEvent.create(eventPayload);
    return clean(doc);
  },

  async listByTenant(tenantId, { outcome = 'All', page = 1, limit = 100 } = {}) {
    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 200);
    const safePage = Math.max(Number(page) || 1, 1);

    if (env.storageMode === 'memory') {
      const filtered = memoryStore.auditEvents.filter(
        (e) => e.tenantId === tenantId && (outcome === 'All' || e.outcome === outcome)
      );
      const start = (safePage - 1) * safeLimit;
      return {
        items: filtered.slice(start, start + safeLimit).map(clean),
        total: filtered.length,
        page: safePage,
        limit: safeLimit,
      };
    }

    const query = { tenantId };
    if (outcome && outcome !== 'All') query.outcome = outcome;

    const [docs, total] = await Promise.all([
      AuditEvent.find(query)
        .sort({ createdAt: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .lean(),
      AuditEvent.countDocuments(query),
    ]);

    return {
      items: docs.map(clean),
      total,
      page: safePage,
      limit: safeLimit,
    };
  },
};
