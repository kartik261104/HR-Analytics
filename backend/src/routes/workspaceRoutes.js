import { Router } from 'express';
import { workspaceController } from '../controllers/workspaceController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { enforceTenantIsolation, requirePermission } from '../middlewares/authorize.js';

export const workspaceRouter = Router();

workspaceRouter.use(authenticate, enforceTenantIsolation);

workspaceRouter.get('/', workspaceController.getWorkspace);
workspaceRouter.post('/cross-tenant-probe', workspaceController.crossTenantProbe);

workspaceRouter.patch(
  '/setup-steps/:stepId',
  requirePermission('canManageWorkspace', 'Workspace Setup'),
  workspaceController.toggleSetupStep
);

workspaceRouter.patch(
  '/settings',
  requirePermission('canManageWorkspace', 'Workspace Settings'),
  workspaceController.updateSettings
);

workspaceRouter.patch(
  '/subscription',
  requirePermission('canManageWorkspace', 'Subscription Entitlements'),
  workspaceController.updateSubscription
);
