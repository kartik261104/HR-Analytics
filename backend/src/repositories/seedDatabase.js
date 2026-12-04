import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { Tenant } from '../models/Tenant.js';
import { User } from '../models/User.js';
import { Employee } from '../models/Employee.js';
import { DepartmentMetric } from '../models/DepartmentMetric.js';
import { MonthlyTrend } from '../models/MonthlyTrend.js';
import { PerformanceCycle } from '../models/PerformanceCycle.js';
import { MetricGlossary } from '../models/MetricGlossary.js';
import { ImportJob } from '../models/ImportJob.js';
import { ReportPreset } from '../models/ReportPreset.js';
import { ExportJob } from '../models/ExportJob.js';
import { AuditEvent } from '../models/AuditEvent.js';
import { memoryStore } from './memoryStore.js';
import { buildSeedData } from './seedData.js';

export async function ensureSeedData() {
  if (!env.seedOnBoot) return;

  if (env.storageMode === 'memory') {
    if (!memoryStore.seeded) {
      memoryStore.seed();
      logger.info('Seeded in-memory workspace data');
    }
    return;
  }

  const existingTenants = await Tenant.countDocuments();
  if (existingTenants > 0) return;

  const data = buildSeedData();
  await Tenant.insertMany(data.tenants);
  await User.insertMany(data.users);
  await Employee.insertMany(data.employees);
  await DepartmentMetric.insertMany(data.departmentMetrics);
  await MonthlyTrend.insertMany(data.monthlyTrends);
  await PerformanceCycle.insertMany(data.performanceCycles);
  await MetricGlossary.insertMany(data.metricGlossary);
  await ImportJob.insertMany(data.importJobs);
  await ReportPreset.insertMany(data.reportPresets);
  await ExportJob.insertMany(data.exportJobs);
  await AuditEvent.insertMany(data.auditEvents);
  logger.info('Seeded MongoDB workspace data');
}
