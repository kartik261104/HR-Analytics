import { env } from '../config/env.js';
import { SupportTicket } from '../models/SupportTicket.js';
import { memoryStore } from './memoryStore.js';

function clean(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj._id;
  delete obj.__v;
  return obj;
}

export const supportRepository = {
  async createTicket(payload) {
    if (env.storageMode === 'memory') {
      const item = { ...payload, createdAt: new Date() };
      memoryStore.supportTickets.unshift(item);
      return clean(item);
    }
    const doc = await SupportTicket.create(payload);
    return clean(doc);
  },

  async listTickets(tenantId) {
    if (env.storageMode === 'memory') {
      return memoryStore.supportTickets.filter((t) => t.tenantId === tenantId).map(clean);
    }
    const docs = await SupportTicket.find({ tenantId }).sort({ createdAt: -1 }).lean();
    return docs.map(clean);
  },
};
