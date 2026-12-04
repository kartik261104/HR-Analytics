import { env } from '../config/env.js';
import { ImportJob } from '../models/ImportJob.js';
import { memoryStore } from './memoryStore.js';

function clean(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj._id;
  delete obj.__v;
  return obj;
}

export const importRepository = {
  async listByTenant(tenantId) {
    if (env.storageMode === 'memory') {
      return memoryStore.importJobs.filter((j) => j.tenantId === tenantId).map(clean);
    }
    const docs = await ImportJob.find({ tenantId }).sort({ createdAt: -1 }).lean();
    return docs.map(clean);
  },

  async findByHash(tenantId, fileHash) {
    if (env.storageMode === 'memory') {
      return clean(memoryStore.importJobs.find((j) => j.tenantId === tenantId && j.fileHash === fileHash));
    }
    const doc = await ImportJob.findOne({ tenantId, fileHash }).lean();
    return clean(doc);
  },

  async findById(tenantId, jobId) {
    if (env.storageMode === 'memory') {
      return clean(memoryStore.importJobs.find((j) => j.tenantId === tenantId && j.id === jobId));
    }
    const doc = await ImportJob.findOne({ tenantId, id: jobId }).lean();
    return clean(doc);
  },

  async create(jobPayload) {
    if (env.storageMode === 'memory') {
      const item = { ...jobPayload, createdAt: new Date() };
      memoryStore.importJobs.unshift(item);
      return clean(item);
    }
    const doc = await ImportJob.create(jobPayload);
    return clean(doc);
  },

  async updateById(tenantId, jobId, updates) {
    if (env.storageMode === 'memory') {
      const idx = memoryStore.importJobs.findIndex((j) => j.tenantId === tenantId && j.id === jobId);
      if (idx === -1) return null;
      memoryStore.importJobs[idx] = { ...memoryStore.importJobs[idx], ...updates };
      return clean(memoryStore.importJobs[idx]);
    }
    const doc = await ImportJob.findOneAndUpdate(
      { tenantId, id: jobId },
      { $set: updates },
      { new: true }
    ).lean();
    return clean(doc);
  },
};
