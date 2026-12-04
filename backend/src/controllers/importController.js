import { importService } from '../services/importService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const importController = {
  listJobs: asyncHandler(async (req, res) => {
    const result = await importService.listJobs(req.auth.tenantId);
    return sendSuccess(res, result);
  }),

  createImport: asyncHandler(async (req, res) => {
    const datasetType = req.body?.datasetType || 'Employee Master';
    if (req.body?.scenario && !req.file) {
      const result = await importService.runScenario({
        tenant: req.auth.tenant,
        user: req.auth.user,
        scenario: req.body.scenario,
        datasetType,
      });
      return sendSuccess(res, result, result.idempotentHit ? 200 : 201);
    }

    const result = await importService.processUpload({
      tenant: req.auth.tenant,
      user: req.auth.user,
      file: req.file,
      datasetType,
    });
    return sendSuccess(res, result, result.idempotentHit ? 200 : 201);
  }),

  resolveIssue: asyncHandler(async (req, res) => {
    const result = await importService.resolveIssue({
      tenantId: req.auth.tenantId,
      user: req.auth.user,
      jobId: req.params.jobId,
      rowNumber: req.params.rowNumber,
    });
    return sendSuccess(res, result);
  }),
};
