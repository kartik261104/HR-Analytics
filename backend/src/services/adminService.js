import crypto from 'node:crypto';
import { deriveRolePermissions } from '../constants/roles.js';
import { auditRepository } from '../repositories/auditRepository.js';
import { sessionRepository } from '../repositories/sessionRepository.js';
import { userRepository } from '../repositories/userRepository.js';
import { auditService } from './auditService.js';
import { AppError, badRequest, conflict, notFound } from '../utils/AppError.js';
import { hashPassword } from '../utils/password.js';

export const adminService = {
  async listUsers(tenantId) {
    const users = await userRepository.findByTenant(tenantId);
    return { users };
  },

  async inviteUser({ tenant, actorUser, payload }) {
    const existing = await userRepository.findActiveOrInvitedByEmail(tenant.id, payload.email);
    if (existing) {
      throw conflict(
        `Duplicate invitation prevented: "${payload.email}" already has an active or pending workspace account (FR-ORG-02).`,
        'DUPLICATE_USER_EMAIL'
      );
    }

    const activeCount = await userRepository.countActiveByTenant(tenant.id);
    if (activeCount >= tenant.seatLimit) {
      throw new AppError(
        403,
        'SEAT_LIMIT_REACHED',
        `Workspace seat limit (${tenant.seatLimit}) reached. Upgrade plan or deactivate unused accounts.`
      );
    }

    const permissions = deriveRolePermissions(payload.role, payload.hasSalaryPermission);
    const tempPassword = crypto.randomBytes(16).toString('hex');

    const newUser = await userRepository.create({
      id: `usr_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      tenantId: tenant.id,
      name: payload.name,
      email: payload.email,
      passwordHash: hashPassword(tempPassword),
      role: payload.role,
      status: 'Invited',
      departmentScope: payload.departmentScope,
      ...permissions,
      lastLoginAt: 'Pending invitation',
    });

    await auditService.log({
      tenantId: tenant.id,
      actorUser,
      action: 'user_invited',
      target: payload.email,
      outcome: 'Completed',
      details: `Invited as ${payload.role}${payload.departmentScope ? ` (${payload.departmentScope})` : ''}.`,
    });

    return { user: newUser };
  },

  async updateUserPermissions({ tenant, actorUser, targetUserId, updates }) {
    const target = await userRepository.findByTenantAndId(tenant.id, targetUserId);
    if (!target) throw notFound('Workspace user not found.');

    if (target.id === actorUser.id && updates.role && updates.role !== actorUser.role) {
      throw badRequest('You cannot modify your own role.');
    }

    const nextRole = updates.role ?? target.role;
    const nextHasSalary =
      updates.hasSalaryPermission !== undefined
        ? updates.hasSalaryPermission
        : target.hasSalaryPermission;
    const derived = deriveRolePermissions(nextRole, nextHasSalary, updates.salaryDetailLevel);

    const nextDepartmentScope =
      nextRole === 'Department Manager'
        ? updates.departmentScope ?? target.departmentScope ?? tenant.departments[0]
        : null;

    const mergedUpdates = {
      role: nextRole,
      departmentScope: nextDepartmentScope,
      ...derived,
    };

    const updated = await userRepository.updateByTenantAndId(tenant.id, targetUserId, mergedUpdates);

    await auditService.log({
      tenantId: tenant.id,
      actorUser,
      action: 'role_or_permission_changed',
      target: target.name,
      outcome: 'Completed',
      details: `Updated permissions: ${Object.keys(updates).join(', ')}.`,
    });

    return { user: updated };
  },

  async updateUserStatus({ tenant, actorUser, targetUserId, status }) {
    if (targetUserId === actorUser.id) {
      throw badRequest('You cannot deactivate your own active session.', 'CANNOT_DEACTIVATE_SELF');
    }

    const target = await userRepository.findByTenantAndId(tenant.id, targetUserId);
    if (!target) throw notFound('Workspace user not found.');

    const prevStatus = target.status;
    const updated = await userRepository.updateByTenantAndId(tenant.id, targetUserId, { status });

    if (status === 'Deactivated') {
      await sessionRepository.revokeAllForUser(tenant.id, targetUserId, 'user_deactivated');
    }

    await auditService.log({
      tenantId: tenant.id,
      actorUser,
      action: status === 'Deactivated' ? 'user_deactivated' : 'user_reactivated',
      target: target.email,
      outcome: 'Completed',
      details: `Account status changed from ${prevStatus} to ${status}.`,
    });

    return { user: updated };
  },

  async listAuditEvents({ tenantId, outcome, page, limit }) {
    const result = await auditRepository.listByTenant(tenantId, { outcome, page, limit });
    return {
      auditEvents: result.items,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
      },
    };
  },
};
