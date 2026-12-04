import { resolveAuthorizedDepartment } from '../middlewares/authorize.js';
import { analyticsService } from '../services/analyticsService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import {
  validateAnalyticsQuery,
  validateEmployeeQuery,
  validateSalaryQuery,
} from '../validators/analyticsValidator.js';

export const analyticsController = {
  dashboard: asyncHandler(async (req, res) => {
    const { periodId, department } = validateAnalyticsQuery(req.query);
    const effectiveDept = await resolveAuthorizedDepartment(req, department);
    const result = await analyticsService.getDashboard({
      tenant: req.auth.tenant,
      user: req.auth.user,
      periodId,
      department: effectiveDept,
    });
    return sendSuccess(res, result);
  }),

  employees: asyncHandler(async (req, res) => {
    const query = validateEmployeeQuery(req.query);
    const effectiveDept = await resolveAuthorizedDepartment(req, query.department);
    const result = await analyticsService.getEmployees({
      tenant: req.auth.tenant,
      user: req.auth.user,
      ...query,
      department: effectiveDept,
    });
    return sendSuccess(res, result);
  }),

  employeeById: asyncHandler(async (req, res) => {
    const result = await analyticsService.getEmployeeById({
      tenant: req.auth.tenant,
      user: req.auth.user,
      employeeId: req.params.id,
    });
    return sendSuccess(res, result);
  }),

  attendance: asyncHandler(async (req, res) => {
    const { periodId, department } = validateAnalyticsQuery(req.query);
    const effectiveDept = await resolveAuthorizedDepartment(req, department);
    const result = await analyticsService.getAttendance({
      tenant: req.auth.tenant,
      periodId,
      department: effectiveDept,
    });
    return sendSuccess(res, result);
  }),

  performance: asyncHandler(async (req, res) => {
    const { periodId, department } = validateAnalyticsQuery(req.query);
    const effectiveDept = await resolveAuthorizedDepartment(req, department);
    const cycleId = typeof req.query?.cycleId === 'string' ? req.query.cycleId : undefined;
    const result = await analyticsService.getPerformance({
      tenant: req.auth.tenant,
      periodId,
      department: effectiveDept,
      cycleId,
    });
    return sendSuccess(res, result);
  }),

  attrition: asyncHandler(async (req, res) => {
    const { periodId, department } = validateAnalyticsQuery(req.query);
    const effectiveDept = await resolveAuthorizedDepartment(req, department);
    const simulateSmallGroup = req.query?.simulateSmallGroup === 'true';
    const result = await analyticsService.getAttrition({
      tenant: req.auth.tenant,
      periodId,
      department: effectiveDept,
      simulateSmallGroup,
    });
    return sendSuccess(res, result);
  }),

  salary: asyncHandler(async (req, res) => {
    const { periodId, department, payBasis, checkMixedCurrency } = validateSalaryQuery(req.query);
    const effectiveDept = await resolveAuthorizedDepartment(req, department);
    const result = await analyticsService.getSalary({
      tenant: req.auth.tenant,
      user: req.auth.user,
      periodId,
      department: effectiveDept,
      payBasis,
      checkMixedCurrency,
    });
    return sendSuccess(res, result);
  }),
};
