import { auditService } from '../services/auditService.js';
import { AppError, forbidden } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const enforceTenantIsolation = asyncHandler(async (req, _res, next) => {
  const { tenantId, user } = req.auth;
  const candidateTenantIds = [
    req.params?.tenantId,
    req.query?.tenantId,
    req.body?.tenantId,
  ].filter(Boolean);

  for (const candidate of candidateTenantIds) {
    if (candidate !== tenantId) {
      await auditService.log({
        tenantId,
        actorUser: user,
        action: 'cross_tenant_access_blocked',
        target: String(candidate),
        outcome: 'Denied',
        details: 'Cross-tenant request rejected server-side per FR-ORG-01.',
      });
      throw new AppError(
        403,
        'TENANT_ISOLATION_VIOLATION',
        `Access denied: User "${user.name}" belongs to "${req.auth.tenant.name}" and cannot access "${candidate}" data.`
      );
    }
  }

  next();
});

export function requirePermission(flagName, targetLabel) {
  return asyncHandler(async (req, _res, next) => {
    const { user, tenantId } = req.auth;
    if (!user[flagName]) {
      await auditService.log({
        tenantId,
        actorUser: user,
        action: 'permission_denied',
        target: targetLabel,
        outcome: 'Denied',
        details: `Blocked access to ${targetLabel}; missing ${flagName} permission.`,
      });
      throw forbidden(`Your current role (${user.role}) is not authorized to access ${targetLabel}.`);
    }
    next();
  });
}

export const requireSalaryAccess = asyncHandler(async (req, _res, next) => {
  const { user, tenantId } = req.auth;
  if (!user.hasSalaryPermission || user.salaryDetailLevel === 'none') {
    await auditService.log({
      tenantId,
      actorUser: user,
      action: 'permission_denied',
      target: 'Salary Analytics',
      outcome: 'Denied',
      details: 'Blocked unauthorized salary access attempt; zero compensation data returned.',
    });
    throw new AppError(
      403,
      'SALARY_ACCESS_DENIED',
      `Permission denied: ${user.role} does not hold explicit compensation-data permission (FR-SAL-01).`
    );
  }
  next();
});

export async function resolveAuthorizedDepartment(req, requestedDepartment) {
  const { user, tenantId } = req.auth;
  if (!user.departmentScope) {
    return requestedDepartment || 'All';
  }

  if (requestedDepartment && requestedDepartment !== user.departmentScope) {
    await auditService.log({
      tenantId,
      actorUser: user,
      action: 'permission_denied',
      target: `Department: ${requestedDepartment}`,
      outcome: 'Denied',
      details: `Department scope "${user.departmentScope}" enforced; rejected request for "${requestedDepartment}".`,
    });
    throw new AppError(
      403,
      'DEPARTMENT_SCOPE_VIOLATION',
      `Access denied: your account is scoped exclusively to "${user.departmentScope}".`
    );
  }

  return user.departmentScope;
}
