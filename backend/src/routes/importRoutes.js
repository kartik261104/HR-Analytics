import { Router } from 'express';
import multer from 'multer';
import { importController } from '../controllers/importController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { enforceTenantIsolation, requirePermission } from '../middlewares/authorize.js';
import { sensitiveActionLimiter } from '../middlewares/rateLimiters.js';
import { badRequest } from '../utils/AppError.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    const ext = file.originalname.split('.').pop()?.toLowerCase();
    if (ext !== 'csv' && ext !== 'xlsx') {
      return cb(
        badRequest(
          `Unsupported file type ".${ext}". Only validated .csv or .xlsx files up to 15 MB are accepted (FR-DATA-01).`,
          'INVALID_FILE_TYPE'
        )
      );
    }
    return cb(null, true);
  },
});

export const importRouter = Router();

importRouter.use(
  authenticate,
  enforceTenantIsolation,
  requirePermission('canImportData', 'Data Management & Import')
);

importRouter.get('/', importController.listJobs);
importRouter.post('/', sensitiveActionLimiter, upload.single('file'), importController.createImport);
importRouter.patch('/:jobId/issues/:rowNumber/resolve', importController.resolveIssue);
