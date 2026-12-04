import { Router } from 'express';
import { adminController } from '../controllers/adminController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { enforceTenantIsolation, requirePermission } from '../middlewares/authorize.js';
import { sensitiveActionLimiter } from '../middlewares/rateLimiters.js';

export const adminRouter = Router();

adminRouter.use(
  authenticate,
  enforceTenantIsolation,
  requirePermission('canManageWorkspace', 'User & Role Administration')
);

adminRouter.get('/users', adminController.listUsers);
adminRouter.post('/users/invite', sensitiveActionLimiter, adminController.inviteUser);
adminRouter.patch('/users/:id/permissions', adminController.updatePermissions);
adminRouter.patch('/users/:id/status', adminController.updateStatus);
adminRouter.get('/audit-events', adminController.listAuditEvents);
