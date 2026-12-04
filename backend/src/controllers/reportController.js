import { resolveAuthorizedDepartment } from '../middlewares/authorize.js';
import { reportService } from '../services/reportService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import {
  validateReportExportBody,
  validateReportPresetBody,
} from '../validators/reportValidator.js';

export const reportController = {
  preview: asyncHandler(async (req, res) => {
    const payload = validateReportExportBody({
      module: req.query?.module || 'employees',
      periodId: req.query?.periodId || 'fy26_ytd',
      department: req.query?.department,
      format: 'CSV',
      includeSalary: req.query?.includeSalary === 'true',
    });
    const effectiveDept = await resolveAuthorizedDepartment(req, payload.department);
    const result = await reportService.preview({
      tenant: req.auth.tenant,
      user: req.auth.user,
      module: payload.module,
      periodId: payload.periodId,
      effectiveDept,
      includeSalary: payload.includeSalary,
    });
    return sendSuccess(res, result);
  }),

  listPresets: asyncHandler(async (req, res) => {
    const result = await reportService.listPresets(req.auth.tenantId);
    return sendSuccess(res, result);
  }),

  createPreset: asyncHandler(async (req, res) => {
    const payload = validateReportPresetBody(req.body);
    const effectiveDept = await resolveAuthorizedDepartment(req, payload.department);
    const result = await reportService.createPreset({
      tenantId: req.auth.tenantId,
      user: req.auth.user,
      payload,
      effectiveDept,
    });
    return sendSuccess(res, result, 201);
  }),

  deletePreset: asyncHandler(async (req, res) => {
    await reportService.deletePreset({
      tenantId: req.auth.tenantId,
      presetId: req.params.id,
    });
    return res.status(204).send();
  }),

  listExports: asyncHandler(async (req, res) => {
    const result = await reportService.listExportJobs(
      req.auth.tenantId,
      req.auth.user.departmentScope || 'All'
    );
    return sendSuccess(res, result);
  }),

  requestExport: asyncHandler(async (req, res) => {
    const payload = validateReportExportBody(req.body);
    const effectiveDept = await resolveAuthorizedDepartment(req, payload.department);
    const result = await reportService.requestExport({
      tenant: req.auth.tenant,
      user: req.auth.user,
      module: payload.module,
      periodId: payload.periodId,
      effectiveDept,
      format: payload.format,
      includeSalary: payload.includeSalary,
      simulateTimeout: payload.simulateTimeout,
    });
    return sendSuccess(res, result, 201);
  }),

  retryExport: asyncHandler(async (req, res) => {
    const result = await reportService.retryExport({
      tenant: req.auth.tenant,
      user: req.auth.user,
      jobId: req.params.id,
    });
    return sendSuccess(res, result);
  }),

  downloadExport: asyncHandler(async (req, res) => {
    const artifact = await reportService.generateDownloadArtifact({
      tenant: req.auth.tenant,
      user: req.auth.user,
      jobId: req.params.id,
    });
    res.setHeader('Content-Type', artifact.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${artifact.filename}"`);
    return res.status(200).send(artifact.buffer);
  }),
};
