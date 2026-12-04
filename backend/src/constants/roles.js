export const USER_ROLES = [
  'HR Manager',
  'CEO / Management',
  'Department Manager',
  'HR Analyst',
  'Workspace Admin',
];

export const USER_STATUSES = ['Active', 'Invited', 'Deactivated'];

export const SALARY_DETAIL_LEVELS = ['none', 'aggregate', 'detailed'];

export const SUBSCRIPTION_STATUSES = ['Active', 'Grace Period', 'Expired'];

export function deriveRolePermissions(role, hasSalaryPermission = false, salaryDetailLevelOverride = null) {
  const canViewEmployeeDetails = role !== 'CEO / Management' && role !== 'Workspace Admin';
  const canImportData = role === 'HR Manager' || role === 'HR Analyst';
  const canExportReports = role !== 'Workspace Admin';
  const canManageWorkspace = role === 'Workspace Admin' || role === 'HR Manager';

  let salaryDetailLevel = 'none';
  if (hasSalaryPermission) {
    if (salaryDetailLevelOverride && ['aggregate', 'detailed'].includes(salaryDetailLevelOverride)) {
      salaryDetailLevel = role === 'CEO / Management' ? 'aggregate' : salaryDetailLevelOverride;
    } else {
      salaryDetailLevel = role === 'CEO / Management' ? 'aggregate' : 'detailed';
    }
  }

  return {
    canViewEmployeeDetails,
    canImportData,
    canExportReports,
    canManageWorkspace,
    hasSalaryPermission: Boolean(hasSalaryPermission),
    salaryDetailLevel,
  };
}
