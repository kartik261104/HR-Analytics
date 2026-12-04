import { env } from '../config/env.js';
import { ExportJob } from '../models/ExportJob.js';
import { ReportPreset } from '../models/ReportPreset.js';
import { memoryStore } from './memoryStore.js';

function clean(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj._id;
  delete obj.__v;
  return obj;
}

export const reportRepository = {
  async listPresets(tenantId) {
    if (env.storageMode === 'memory') {
      return memoryStore.reportPresets.filter((p) => p.tenantId === tenantId).map(clean);
    }
    const docs = await ReportPreset.find({ tenantId }).sort({ createdAt: -1 }).lean();
    return docs.map(clean);
  },

  async createPreset(presetPayload) {
    if (env.storageMode === 'memory') {
      const item = { ...presetPayload, createdAt: new Date() };
      memoryStore.reportPresets.unshift(item);
      return clean(item);
    }
    const doc = await ReportPreset.create(presetPayload);
    return clean(doc);
  },

  async deletePreset(tenantId, presetId) {
    if (env.storageMode === 'memory') {
      const before = memoryStore.reportPresets.length;
      memoryStore.reportPresets = memoryStore.reportPresets.filter(
        (p) => !(p.tenantId === tenantId && p.id === presetId)
      );
      return memoryStore.reportPresets.length < before;
    }
    const res = await ReportPreset.deleteOne({ tenantId, id: presetId });
    return res.deletedCount > 0;
  },

  async listExportJobs(tenantId) {
    if (env.storageMode === 'memory') {
      return memoryStore.exportJobs.filter((j) => j.tenantId === tenantId).map(clean);
    }
    const docs = await ExportJob.find({ tenantId }).sort({ createdAt: -1 }).lean();
    return docs.map(clean);
  },

  async findExportJobById(tenantId, jobId) {
    if (env.storageMode === 'memory') {
      return clean(memoryStore.exportJobs.find((j) => j.tenantId === tenantId && j.id === jobId));
    }
    const doc = await ExportJob.findOne({ tenantId, id: jobId }).lean();
    return clean(doc);
  },

  async createExportJob(jobPayload) {
    if (env.storageMode === 'memory') {
      const item = { ...jobPayload, createdAt: new Date() };
      memoryStore.exportJobs.unshift(item);
      return clean(item);
    }
    const doc = await ExportJob.create(jobPayload);
    return clean(doc);
  },

  async updateExportJob(tenantId, jobId, updates) {
    if (env.storageMode === 'memory') {
      const idx = memoryStore.exportJobs.findIndex((j) => j.tenantId === tenantId && j.id === jobId);
      if (idx === -1) return null;
      memoryStore.exportJobs[idx] = { ...memoryStore.exportJobs[idx], ...updates };
      return clean(memoryStore.exportJobs[idx]);
    }
    const doc = await ExportJob.findOneAndUpdate(
      { tenantId, id: jobId },
      { $set: updates },
      { new: true }
    ).lean();
    return clean(doc);
  },
};
