import { env } from '../config/env.js';
import { Session } from '../models/Session.js';
import { memoryStore } from './memoryStore.js';

export const sessionRepository = {
  async create(sessionPayload) {
    if (env.storageMode === 'memory') {
      memoryStore.sessions.push({ ...sessionPayload });
      return { ...sessionPayload };
    }
    const doc = await Session.create(sessionPayload);
    return doc.toObject();
  },

  async findByJti(jti) {
    if (env.storageMode === 'memory') {
      const found = memoryStore.sessions.find((s) => s.jti === jti);
      return found ? { ...found } : null;
    }
    return Session.findOne({ jti }).lean();
  },

  async touchActivity(jti, now = new Date()) {
    if (env.storageMode === 'memory') {
      const idx = memoryStore.sessions.findIndex((s) => s.jti === jti);
      if (idx !== -1) memoryStore.sessions[idx].lastActivityAt = now;
      return;
    }
    await Session.updateOne({ jti }, { $set: { lastActivityAt: now } });
  },

  async revokeByJti(jti, reason = 'user_logout') {
    const now = new Date();
    if (env.storageMode === 'memory') {
      const idx = memoryStore.sessions.findIndex((s) => s.jti === jti);
      if (idx !== -1) {
        memoryStore.sessions[idx].revokedAt = now;
        memoryStore.sessions[idx].revokedReason = reason;
      }
      return;
    }
    await Session.updateOne({ jti }, { $set: { revokedAt: now, revokedReason: reason } });
  },

  async revokeAllForUser(tenantId, userId, reason = 'user_deactivated') {
    const now = new Date();
    if (env.storageMode === 'memory') {
      for (const s of memoryStore.sessions) {
        if (s.tenantId === tenantId && s.userId === userId && !s.revokedAt) {
          s.revokedAt = now;
          s.revokedReason = reason;
        }
      }
      return;
    }
    await Session.updateMany(
      { tenantId, userId, revokedAt: null },
      { $set: { revokedAt: now, revokedReason: reason } }
    );
  },
};
