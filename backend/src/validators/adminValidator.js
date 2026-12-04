import { USER_ROLES } from '../constants/roles.js';
import { badRequest } from '../utils/AppError.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateInviteUserBody(body, tenantDepartments) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const role = body?.role;
  const hasSalaryPermission = Boolean(body?.hasSalaryPermission);
  let departmentScope =
    typeof body?.departmentScope === 'string' && body.departmentScope.trim()
      ? body.departmentScope.trim()
      : null;

  const errors = [];
  if (name.length < 2 || name.length > 100) {
    errors.push({ field: 'name', message: 'Full name must be 2–100 characters.' });
  }
  if (!email || !EMAIL_REGEX.test(email) || email.length > 254) {
    errors.push({ field: 'email', message: 'A valid work email is required.' });
  }
  if (!USER_ROLES.includes(role)) {
    errors.push({ field: 'role', message: 'Invalid workspace role.' });
  }

  if (role === 'Department Manager') {
    if (!departmentScope || !tenantDepartments.includes(departmentScope)) {
      errors.push({
        field: 'departmentScope',
        message: 'Department Manager requires a valid workspace department scope.',
      });
    }
  } else {
    departmentScope = null;
  }

  if (errors.length > 0) {
    throw badRequest('Validation failed', 'VALIDATION_ERROR', errors);
  }

  return { name, email, role, departmentScope, hasSalaryPermission };
}

export function validateUpdatePermissionsBody(body, tenantDepartments) {
  const updates = {};

  if (body?.role !== undefined) {
    if (!USER_ROLES.includes(body.role)) {
      throw badRequest('Invalid workspace role.', 'VALIDATION_ERROR');
    }
    updates.role = body.role;
  }

  if (body?.departmentScope !== undefined) {
    if (body.departmentScope === null || body.departmentScope === '') {
      updates.departmentScope = null;
    } else if (tenantDepartments.includes(body.departmentScope)) {
      updates.departmentScope = body.departmentScope;
    } else {
      throw badRequest('Invalid department scope for this workspace.', 'VALIDATION_ERROR');
    }
  }

  if (body?.hasSalaryPermission !== undefined) {
    updates.hasSalaryPermission = Boolean(body.hasSalaryPermission);
  }

  if (body?.salaryDetailLevel !== undefined) {
    if (!['none', 'aggregate', 'detailed'].includes(body.salaryDetailLevel)) {
      throw badRequest('Invalid salaryDetailLevel.', 'VALIDATION_ERROR');
    }
    updates.salaryDetailLevel = body.salaryDetailLevel;
  }

  if (Object.keys(updates).length === 0) {
    throw badRequest('No valid permission fields provided.', 'VALIDATION_ERROR');
  }

  return updates;
}

export function validateUserStatusBody(body) {
  const status = body?.status;
  if (!['Active', 'Deactivated'].includes(status)) {
    throw badRequest('Status must be Active or Deactivated.', 'VALIDATION_ERROR');
  }
  return { status };
}
