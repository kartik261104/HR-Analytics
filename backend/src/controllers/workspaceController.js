import { auditService } from '../services/auditService.js';
import { workspaceService } from '../services/workspaceService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import {
  validateSubscriptionBody,
  validateWorkspaceSettingsBody,
} from '../validators/workspaceValidator.js';

export const workspaceController = {
  getWorkspace: asyncHandler(async (req, res) => {
    const result = await workspaceService.getWorkspace(req.auth.tenantId);
    return sendSuccess(res, result);
  }),

  toggleSetupStep: asyncHandler(async (req, res) => {
    const result = await workspaceService.toggleSetupStep({
      tenantId: req.auth.tenantId,
      user: req.auth.user,
      stepId: req.params.stepId,
      completed: req.body?.completed,
    });
    return sendSuccess(res, result);
  }),

  updateSettings: asyncHandler(async (req, res) => {
    const policyUpdates = validateWorkspaceSettingsBody(req.body);
    const result = await workspaceService.updateSettings({
      tenantId: req.auth.tenantId,
      user: req.auth.user,
      policyUpdates,
    });
    return sendSuccess(res, result);
  }),

  updateSubscription: asyncHandler(async (req, res) => {
    const { subscriptionStatus } = validateSubscriptionBody(req.body);
    const result = await workspaceService.updateSubscription({
      tenantId: req.auth.tenantId,
      user: req.auth.user,
      subscriptionStatus,
    });
    return sendSuccess(res, result);
  }),

  crossTenantProbe: asyncHandler(async (req, res) => {
    const targetTenantId = String(req.body?.targetTenantId || '');
    if (targetTenantId && targetTenantId !== req.auth.tenantId) {
      await auditService.log({
        tenantId: req.auth.tenantId,
        actorUser: req.auth.user,
        action: 'cross_tenant_access_blocked',
        target: targetTenantId,
        outcome: 'Denied',
        details: 'Cross-tenant request rejected server-side per FR-ORG-01.',
      });
      throw new AppError(
        403,
        'TENANT_ISOLATION_VIOLATION',
        `Access denied: User "${req.auth.user.name}" belongs to "${req.auth.tenant.name}" and cannot read "${targetTenantId}" data. Cross-tenant boundary enforced.`
      );
    }
    return sendSuccess(res, { tenantId: req.auth.tenantId, isolated: true });
  }),
};
