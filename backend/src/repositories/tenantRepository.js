import { env } from '../config/env.js';
import { Tenant } from '../models/Tenant.js';
import { memoryStore } from './memoryStore.js';

function clean(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj._id;
  delete obj.__v;
  return obj;
}

export const tenantRepository = {
  async findById(tenantId) {
    if (env.storageMode === 'memory') {
      return clean(memoryStore.tenants.find((t) => t.id === tenantId));
    }
    const doc = await Tenant.findOne({ id: tenantId }).lean();
    return clean(doc);
  },

  async listPublicSummaries() {
    if (env.storageMode === 'memory') {
      return memoryStore.tenants.map((t) => ({ id: t.id, name: t.name, city: t.city }));
    }
    const docs = await Tenant.find({}, { id: 1, name: 1, city: 1, _id: 0 }).lean();
    return docs;
  },

  async updateById(tenantId, updates) {
    if (env.storageMode === 'memory') {
      const idx = memoryStore.tenants.findIndex((t) => t.id === tenantId);
      if (idx === -1) return null;
      memoryStore.tenants[idx] = { ...memoryStore.tenants[idx], ...updates };
      return clean(memoryStore.tenants[idx]);
    }
    const doc = await Tenant.findOneAndUpdate({ id: tenantId }, { $set: updates }, { new: true }).lean();
    return clean(doc);
  },
};
