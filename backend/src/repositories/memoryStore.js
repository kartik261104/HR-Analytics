import { buildSeedData } from './seedData.js';

function clone(value) {
  return structuredClone(value);
}

class MemoryStore {
  constructor() {
    this.reset(false);
  }

  reset(withSeed = true) {
    this.tenants = [];
    this.users = [];
    this.sessions = [];
    this.employees = [];
    this.departmentMetrics = [];
    this.monthlyTrends = [];
    this.performanceCycles = [];
    this.metricGlossary = [];
    this.importJobs = [];
    this.reportPresets = [];
    this.exportJobs = [];
    this.auditEvents = [];
    this.supportTickets = [];
    this.seeded = false;

    if (withSeed) {
      this.seed();
    }
  }

  seed() {
    const data = buildSeedData();
    this.tenants = clone(data.tenants);
    this.users = clone(data.users);
    this.employees = clone(data.employees);
    this.departmentMetrics = clone(data.departmentMetrics);
    this.monthlyTrends = clone(data.monthlyTrends);
    this.performanceCycles = clone(data.performanceCycles);
    this.metricGlossary = clone(data.metricGlossary);
    this.importJobs = clone(data.importJobs);
    this.reportPresets = clone(data.reportPresets);
    this.exportJobs = clone(data.exportJobs);
    this.auditEvents = clone(data.auditEvents);
    this.sessions = [];
    this.supportTickets = [];
    this.seeded = true;
  }
}

export const memoryStore = new MemoryStore();
