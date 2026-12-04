import { VALID_PERIOD_IDS } from '../constants/periods.js';
import { badRequest } from '../utils/AppError.js';

const VALID_EMPLOYEE_STATUSES = ['All', 'Active', 'Probation', 'On Notice', 'Exited'];
const VALID_PAY_BASES = ['Annual CTC', 'Monthly Gross'];

export function validateAnalyticsQuery(query) {
  const periodId = typeof query?.periodId === 'string' ? query.periodId : 'fy26_ytd';
  if (!VALID_PERIOD_IDS.includes(periodId)) {
    throw badRequest(`Unsupported periodId "${periodId}".`, 'VALIDATION_ERROR', [
      { field: 'periodId', message: `Must be one of: ${VALID_PERIOD_IDS.join(', ')}` },
    ]);
  }

  const department = typeof query?.department === 'string' ? query.department.trim() : undefined;
  if (department && department.length > 100) {
    throw badRequest('Invalid department filter.', 'VALIDATION_ERROR');
  }

  const comparePrior = query?.comparePrior === 'true';
  return { periodId, department, comparePrior };
}

export function validateEmployeeQuery(query) {
  const base = validateAnalyticsQuery(query);
  const status = typeof query?.status === 'string' ? query.status : 'All';
  if (!VALID_EMPLOYEE_STATUSES.includes(status)) {
    throw badRequest(`Invalid employee status "${status}".`, 'VALIDATION_ERROR');
  }
  const location = typeof query?.location === 'string' ? query.location.trim() : 'All';
  const search = typeof query?.search === 'string' ? query.search.trim().slice(0, 100) : '';
  const includeUnclassified = query?.includeUnclassified !== 'false';
  const page = Math.max(Number(query?.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query?.limit) || 50, 1), 200);

  return { ...base, status, location, search, includeUnclassified, page, limit };
}

export function validateSalaryQuery(query) {
  const base = validateAnalyticsQuery(query);
  const payBasis = typeof query?.payBasis === 'string' ? query.payBasis : 'Annual CTC';
  if (!VALID_PAY_BASES.includes(payBasis)) {
    throw badRequest(`Invalid payBasis "${payBasis}".`, 'VALIDATION_ERROR');
  }
  const checkMixedCurrency = query?.checkMixedCurrency === 'true';
  return { ...base, payBasis, checkMixedCurrency };
}
