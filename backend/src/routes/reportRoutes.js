import { Router } from 'express';
import { reportController } from '../controllers/reportController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { enforceTenantIsolation, requirePermission } from '../middlewares/authorize.js';
import { sensitiveActionLimiter } from '../middlewares/rateLimiters.js';

export const reportRouter = Router();

reportRouter.use(
  authenticate,
  enforceTenantIsolation,
  requirePermission('canExportReports', 'Reports & Exports')
);

reportRouter.get('/preview', reportController.preview);

reportRouter.get('/presets', reportController.listPresets);
reportRouter.post('/presets', reportController.createPreset);
reportRouter.delete('/presets/:id', reportController.deletePreset);

reportRouter.get('/exports', reportController.listExports);
reportRouter.post('/exports', sensitiveActionLimiter, reportController.requestExport);
reportRouter.post('/exports/:id/retry', sensitiveActionLimiter, reportController.retryExport);
reportRouter.get('/exports/:id/download', reportController.downloadExport);
