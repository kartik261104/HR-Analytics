import { VALID_PERIOD_IDS } from '../constants/periods.js';
import { badRequest } from '../utils/AppError.js';

const VALID_MODULES = ['dashboard', 'employees', 'attendance', 'performance', 'attrition', 'salary'];
const VALID_FORMATS = ['CSV', 'XLSX', 'PDF'];

export function validateReportExportBody(body) {
  const module = typeof body?.module === 'string' ? body.module : '';
  const periodId = typeof body?.periodId === 'string' ? body.periodId : 'fy26_ytd';
  const department = typeof body?.department === 'string' ? body.department.trim() : undefined;
  const format = typeof body?.format === 'string' ? body.format.toUpperCase() : 'CSV';
  const includeSalary = Boolean(body?.includeSalary);
  const simulateTimeout = Boolean(body?.simulateTimeout);

  const errors = [];
  if (!VALID_MODULES.includes(module)) {
    errors.push({ field: 'module', message: 'Invalid report module.' });
  }
  if (!VALID_PERIOD_IDS.includes(periodId)) {
    errors.push({ field: 'periodId', message: 'Invalid reporting period.' });
  }
  if (!VALID_FORMATS.includes(format)) {
    errors.push({ field: 'format', message: 'Format must be CSV, XLSX, or PDF.' });
  }
  if (errors.length > 0) {
    throw badRequest('Validation failed', 'VALIDATION_ERROR', errors);
  }

  return { module, periodId, department, format, includeSalary, simulateTimeout };
}

export function validateReportPresetBody(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const module = typeof body?.module === 'string' ? body.module : '';
  const periodId = typeof body?.periodId === 'string' ? body.periodId : 'fy26_ytd';
  const department = typeof body?.department === 'string' ? body.department.trim() : 'All';
  const format = typeof body?.format === 'string' ? body.format.toUpperCase() : 'CSV';
  const includeSalaryColumns = Boolean(body?.includeSalaryColumns);

  const errors = [];
  if (name.length < 2 || name.length > 100) {
    errors.push({ field: 'name', message: 'Preset name must be 2–100 characters.' });
  }
  if (!VALID_MODULES.includes(module)) {
    errors.push({ field: 'module', message: 'Invalid module.' });
  }
  if (!VALID_PERIOD_IDS.includes(periodId)) {
    errors.push({ field: 'periodId', message: 'Invalid periodId.' });
  }
  if (!VALID_FORMATS.includes(format)) {
    errors.push({ field: 'format', message: 'Invalid format.' });
  }
  if (errors.length > 0) {
    throw badRequest('Validation failed', 'VALIDATION_ERROR', errors);
  }

  return { name, module, periodId, department, format, includeSalaryColumns };
}
