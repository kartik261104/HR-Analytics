import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { memoryStore } from './memoryStore.js';

export function toSafeUser(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj._id;
  delete obj.__v;
  delete obj.passwordHash;
  return obj;
}

export const userRepository = {
  async findByEmailForAuth(email) {
    const normalized = email.trim().toLowerCase();
    if (env.storageMode === 'memory') {
      const active = memoryStore.users.find(
        (u) => u.email.toLowerCase() === normalized && u.status === 'Active'
      );
      return active ? { ...active } : null;
    }
    const doc = await User.findOne({ email: normalized, status: 'Active' }).select('+passwordHash').lean();
    return doc ? { ...doc } : null;
  },

  async findById(userId) {
    if (env.storageMode === 'memory') {
      return toSafeUser(memoryStore.users.find((u) => u.id === userId));
    }
    const doc = await User.findOne({ id: userId }).lean();
    return toSafeUser(doc);
  },

  async findByTenantAndId(tenantId, userId) {
    if (env.storageMode === 'memory') {
      return toSafeUser(memoryStore.users.find((u) => u.tenantId === tenantId && u.id === userId));
    }
    const doc = await User.findOne({ tenantId, id: userId }).lean();
    return toSafeUser(doc);
  },

  async findByTenant(tenantId) {
    if (env.storageMode === 'memory') {
      return memoryStore.users.filter((u) => u.tenantId === tenantId).map(toSafeUser);
    }
    const docs = await User.find({ tenantId }).sort({ createdAt: 1 }).lean();
    return docs.map(toSafeUser);
  },

  async findActiveOrInvitedByEmail(tenantId, email) {
    const normalized = email.trim().toLowerCase();
    if (env.storageMode === 'memory') {
      return toSafeUser(
        memoryStore.users.find(
          (u) =>
            u.tenantId === tenantId &&
            u.email.toLowerCase() === normalized &&
            u.status !== 'Deactivated'
        )
      );
    }
    const doc = await User.findOne({
      tenantId,
      email: normalized,
      status: { $in: ['Active', 'Invited'] },
    }).lean();
    return toSafeUser(doc);
  },

  async countActiveByTenant(tenantId) {
    if (env.storageMode === 'memory') {
      return memoryStore.users.filter((u) => u.tenantId === tenantId && u.status === 'Active').length;
    }
    return User.countDocuments({ tenantId, status: 'Active' });
  },

  async listDemoActiveUsers() {
    if (env.storageMode === 'memory') {
      return memoryStore.users.filter((u) => u.status === 'Active').map(toSafeUser);
    }
    const docs = await User.find({ status: 'Active' }).lean();
    return docs.map(toSafeUser);
  },

  async create(userPayload) {
    if (env.storageMode === 'memory') {
      memoryStore.users.push({ ...userPayload });
      return toSafeUser(userPayload);
    }
    const created = await User.create(userPayload);
    return toSafeUser(created);
  },

  async updateByTenantAndId(tenantId, userId, updates) {
    if (env.storageMode === 'memory') {
      const idx = memoryStore.users.findIndex((u) => u.tenantId === tenantId && u.id === userId);
      if (idx === -1) return null;
      memoryStore.users[idx] = { ...memoryStore.users[idx], ...updates };
      return toSafeUser(memoryStore.users[idx]);
    }
    const doc = await User.findOneAndUpdate(
      { tenantId, id: userId },
      { $set: updates },
      { new: true }
    ).lean();
    return toSafeUser(doc);
  },
};
