import assert from 'node:assert/strict';
import test from 'node:test';
import { deriveRolePermissions } from '../../src/constants/roles.js';
import { hashPassword, verifyPassword } from '../../src/utils/password.js';
import { validateInviteUserBody, validateUpdatePermissionsBody } from '../../src/validators/adminValidator.js';
import { validateAnalyticsQuery } from '../../src/validators/analyticsValidator.js';
import { validateLoginBody } from '../../src/validators/authValidator.js';

test('password hashing uses salted scrypt and verifies securely', () => {
  const hash1 = hashPassword('Meridian@2026');
  const hash2 = hashPassword('Meridian@2026');
  assert.notEqual(hash1, hash2);
  assert.equal(verifyPassword('Meridian@2026', hash1), true);
  assert.equal(verifyPassword('WrongPassword', hash1), false);
  assert.equal(verifyPassword('Meridian@2026', 'malformed'), false);
});

test('deriveRolePermissions enforces CEO aggregate-only salary and admin restrictions', () => {
  const ceoWithSalary = deriveRolePermissions('CEO / Management', true);
  assert.equal(ceoWithSalary.canViewEmployeeDetails, false);
  assert.equal(ceoWithSalary.salaryDetailLevel, 'aggregate');
  assert.equal(ceoWithSalary.canImportData, false);

  const analystNoSalary = deriveRolePermissions('HR Analyst', false);
  assert.equal(analystNoSalary.canViewEmployeeDetails, true);
  assert.equal(analystNoSalary.canImportData, true);
  assert.equal(analystNoSalary.salaryDetailLevel, 'none');

  const admin = deriveRolePermissions('Workspace Admin', false);
  assert.equal(admin.canManageWorkspace, true);
  assert.equal(admin.canExportReports, false);
});

test('validators reject invalid payloads and enforce enum constraints', () => {
  assert.throws(() => validateLoginBody({ email: 'bad-email', password: '123' }));
  assert.throws(() => validateAnalyticsQuery({ periodId: 'invalid_period' }));
  assert.throws(() =>
    validateInviteUserBody(
      {
        name: 'Test Manager',
        email: 'mgr@sahyadri.in',
        role: 'Department Manager',
        departmentScope: 'NonExistentDept',
      },
      ['Engineering', 'Operations']
    )
  );
  assert.throws(() => validateUpdatePermissionsBody({}, ['Engineering']));
});
