import { adminService } from '../services/adminService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import {
  validateInviteUserBody,
  validateUpdatePermissionsBody,
  validateUserStatusBody,
} from '../validators/adminValidator.js';

export const adminController = {
  listUsers: asyncHandler(async (req, res) => {
    const result = await adminService.listUsers(req.auth.tenantId);
    return sendSuccess(res, result);
  }),

  inviteUser: asyncHandler(async (req, res) => {
    const payload = validateInviteUserBody(req.body, req.auth.tenant.departments);
    const result = await adminService.inviteUser({
      tenant: req.auth.tenant,
      actorUser: req.auth.user,
      payload,
    });
    return sendSuccess(res, result, 201);
  }),

  updatePermissions: asyncHandler(async (req, res) => {
    const updates = validateUpdatePermissionsBody(req.body, req.auth.tenant.departments);
    const result = await adminService.updateUserPermissions({
      tenant: req.auth.tenant,
      actorUser: req.auth.user,
      targetUserId: req.params.id,
      updates,
    });
    return sendSuccess(res, result);
  }),

  updateStatus: asyncHandler(async (req, res) => {
    const { status } = validateUserStatusBody(req.body);
    const result = await adminService.updateUserStatus({
      tenant: req.auth.tenant,
      actorUser: req.auth.user,
      targetUserId: req.params.id,
      status,
    });
    return sendSuccess(res, result);
  }),

  listAuditEvents: asyncHandler(async (req, res) => {
    const outcome = typeof req.query?.outcome === 'string' ? req.query.outcome : 'All';
    const page = Number(req.query?.page) || 1;
    const limit = Number(req.query?.limit) || 100;
    const result = await adminService.listAuditEvents({
      tenantId: req.auth.tenantId,
      outcome,
      page,
      limit,
    });
    return sendSuccess(res, result);
  }),
};
