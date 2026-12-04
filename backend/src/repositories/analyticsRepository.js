import { env } from '../config/env.js';
import { Employee } from '../models/Employee.js';
import { DepartmentMetric } from '../models/DepartmentMetric.js';
import { MonthlyTrend } from '../models/MonthlyTrend.js';
import { PerformanceCycle } from '../models/PerformanceCycle.js';
import { MetricGlossary } from '../models/MetricGlossary.js';
import { memoryStore } from './memoryStore.js';

function clean(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj._id;
  delete obj.__v;
  return obj;
}

export const analyticsRepository = {
  async listDepartmentMetrics(tenantId) {
    if (env.storageMode === 'memory') {
      return memoryStore.departmentMetrics.filter((d) => d.tenantId === tenantId).map(clean);
    }
    const docs = await DepartmentMetric.find({ tenantId }).lean();
    return docs.map(clean);
  },

  async listMonthlyTrends(tenantId) {
    if (env.storageMode === 'memory') {
      return memoryStore.monthlyTrends
        .filter((m) => m.tenantId === tenantId)
        .sort((a, b) => a.monthOrder - b.monthOrder)
        .map(clean);
    }
    const docs = await MonthlyTrend.find({ tenantId }).sort({ monthOrder: 1 }).lean();
    return docs.map(clean);
  },

  async listPerformanceCycles(tenantId) {
    if (env.storageMode === 'memory') {
      return memoryStore.performanceCycles.filter((c) => c.tenantId === tenantId).map(clean);
    }
    const docs = await PerformanceCycle.find({ tenantId }).lean();
    return docs.map(clean);
  },

  async listEmployees(tenantId, filters = {}) {
    const {
      department = 'All',
      includeUnclassified = true,
      status = 'All',
      location = 'All',
      search = '',
    } = filters;

    let rows;
    if (env.storageMode === 'memory') {
      rows = memoryStore.employees.filter((e) => e.tenantId === tenantId).map(clean);
    } else {
      const query = { tenantId };
      if (department !== 'All') {
        query.department = department === 'Unclassified' ? null : department;
      } else if (!includeUnclassified) {
        query.department = { $ne: null };
      }
      if (status !== 'All') query.status = status;
      if (location !== 'All') query.location = location;
      rows = (await Employee.find(query).lean()).map(clean);
    }

    return rows.filter((e) => {
      if (department !== 'All') {
        const expected = department === 'Unclassified' ? null : department;
        if (e.department !== expected) return false;
      } else if (!includeUnclassified && e.department === null) {
        return false;
      }
      if (status !== 'All' && e.status !== status) return false;
      if (location !== 'All' && e.location !== location) return false;
      if (search && search.trim()) {
        const hay = `${e.name} ${e.employeeCode} ${e.roleTitle} ${e.department ?? 'Unclassified'}`.toLowerCase();
        if (!hay.includes(search.trim().toLowerCase())) return false;
      }
      return true;
    });
  },

  async findEmployeeById(tenantId, employeeId) {
    if (env.storageMode === 'memory') {
      return clean(memoryStore.employees.find((e) => e.tenantId === tenantId && e.id === employeeId));
    }
    const doc = await Employee.findOne({ tenantId, id: employeeId }).lean();
    return clean(doc);
  },

  async listEmployeeLocations(tenantId, departmentScope = null) {
    const rows = await this.listEmployees(tenantId, {
      department: departmentScope || 'All',
      includeUnclassified: true,
    });
    return Array.from(new Set(rows.map((r) => r.location)));
  },

  async upsertEmployeesFromImport(tenantId, records) {
    if (!records || records.length === 0) return;
    if (env.storageMode === 'memory') {
      for (const rec of records) {
        const idx = memoryStore.employees.findIndex(
          (e) => e.tenantId === tenantId && e.employeeCode === rec.employeeCode
        );
        if (idx === -1) {
          memoryStore.employees.push({ ...rec, tenantId });
        }
      }
      return;
    }

    const ops = records.map((rec) => ({
      updateOne: {
        filter: { tenantId, employeeCode: rec.employeeCode },
        update: { $setOnInsert: { ...rec, tenantId } },
        upsert: true,
      },
    }));
    await Employee.bulkWrite(ops, { ordered: false });
  },

  async listGlossary({ module = 'All', search = '' } = {}) {
    let entries;
    if (env.storageMode === 'memory') {
      entries = memoryStore.metricGlossary.map(clean);
    } else {
      entries = (await MetricGlossary.find({}).lean()).map(clean);
    }
    return entries.filter((item) => {
      if (module !== 'All' && item.module !== module) return false;
      if (search && search.trim()) {
        const hay = `${item.name} ${item.definition} ${item.formula}`.toLowerCase();
        if (!hay.includes(search.trim().toLowerCase())) return false;
      }
      return true;
    });
  },
};
