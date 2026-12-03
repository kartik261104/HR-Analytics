export type ScreenId =
  | 'dashboard'
  | 'employees'
  | 'attendance'
  | 'performance'
  | 'attrition'
  | 'salary'
  | 'reports'
  | 'import'
  | 'admin'
  | 'glossary'
  | 'settings'
  | 'setup';

export type UserRole =
  | 'HR Manager'
  | 'CEO / Management'
  | 'Department Manager'
  | 'HR Analyst'
  | 'Workspace Admin';

export type ScreenSimulationMode =
  | 'normal'
  | 'loading'
  | 'empty'
  | 'partial-error'
  | 'stale'
  | 'offline';

export type SubscriptionStatus = 'Active' | 'Grace Period' | 'Expired';

export type ReportingPeriodId =
  | 'fy26_ytd'
  | 'q4_2026'
  | 'q3_2026'
  | 'nov_2026'
  | 'empty_jan_2025';

export interface ReportingPeriodOption {
  id: ReportingPeriodId;
  label: string;
  shortLabel: string;
  dateRange: string;
  comparablePriorLabel: string | null;
  hasPartialHistory: boolean;
  historyCaveat?: string;
}

export interface TenantWorkspace {
  id: string;
  name: string;
  industry: string;
  city: string;
  timezone: string;
  currency: 'INR';
  planName: string;
  seatLimit: number;
  subscriptionStatus: SubscriptionStatus;
  lastRefreshedAt: string;
  sourceLabel: string;
  setupSteps: SetupStep[];
  departments: string[];
}

export interface SetupStep {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  required: boolean;
  targetScreen?: ScreenId;
}

export interface WorkspaceUser {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'Active' | 'Invited' | 'Deactivated';
  departmentScope: string | null; // null means organization-wide
  hasSalaryPermission: boolean;
  salaryDetailLevel: 'none' | 'aggregate' | 'detailed';
  canViewEmployeeDetails: boolean;
  canImportData: boolean;
  canExportReports: boolean;
  canManageWorkspace: boolean;
  lastLoginAt: string;
}

export type EmploymentStatus = 'Active' | 'Probation' | 'On Notice' | 'Exited';
export type EmploymentType = 'Full-time' | 'Contract';

export interface EmployeeRecord {
  id: string;
  tenantId: string;
  employeeCode: string;
  name: string;
  roleTitle: string;
  department: string | null; // null represents unclassified/missing department (FR-EMP-04)
  status: EmploymentStatus;
  employmentType: EmploymentType;
  location: string;
  joinDate: string;
  tenureMonths: number;
  managerName: string;
  annualCtcInr: number;
  monthlyGrossInr: number;
  currency: 'INR' | 'USD';
  payBasis: 'Annual CTC' | 'Monthly Gross';
}

export interface DepartmentAttendanceSummary {
  department: string;
  headcount: number;
  presentPct: number;
  approvedLeavePct: number;
  recordedAbsencePct: number;
  missingUnloggedPct: number;
  priorPresentPct: number | null;
}

export interface MonthlyTrendPoint {
  month: string;
  headcount: number;
  hires: number;
  exits: number;
  voluntaryExits: number;
  involuntaryExits: number;
  unknownExits: number;
  attendanceRate: number;
  missingAttendancePct: number;
  attritionRate: number;
  payrollCostLakhs: number;
  isPartialHistory?: boolean;
}

export interface PerformanceCycle {
  id: string;
  name: string;
  period: string;
  status: 'Completed' | 'In Progress';
  eligibleEmployees: number;
  completedReviews: number;
  missingReviews: number;
  scaleDefinition: string;
  ratings: {
    ratingLabel: string;
    scoreBand: string;
    count: number;
  }[];
  departmentCoverage: {
    department: string;
    eligible: number;
    completed: number;
    missing: number;
    avgRating: number | null;
  }[];
}

export interface MetricGlossaryEntry {
  id: string;
  name: string;
  module:
    | 'HR Dashboard'
    | 'Employee Analytics'
    | 'Attendance Analytics'
    | 'Performance Analytics'
    | 'Attrition Analytics'
    | 'Salary Analytics';
  definition: string;
  formula: string;
  numerator: string;
  denominator: string;
  unit: string;
  exclusions: string;
  caveats: string;
  version: string;
  signedOffBy: string;
}

export interface ImportRowIssue {
  rowNumber: number;
  employeeCode: string;
  field: string;
  severity: 'error' | 'warning' | 'duplicate';
  message: string;
  rawValue: string;
  resolved?: boolean;
}

export interface ImportJob {
  id: string;
  tenantId: string;
  fileName: string;
  fileHash: string;
  datasetType: 'Employee Master' | 'Attendance Log' | 'Performance Cycle' | 'Compensation Sheet';
  uploadedBy: string;
  uploadedAt: string;
  status: 'Published' | 'Accepted Partial' | 'Rejected' | 'Validating';
  submittedRows: number;
  acceptedRows: number;
  rejectedRows: number;
  duplicateRows: number;
  warningRows: number;
  issues: ImportRowIssue[];
}

export interface ReportPreset {
  id: string;
  name: string;
  module: ScreenId;
  periodId: ReportingPeriodId;
  department: string;
  format: 'CSV' | 'XLSX' | 'PDF';
  includeSalaryColumns: boolean;
  createdBy: string;
  createdAt: string;
}

export interface ExportJob {
  id: string;
  tenantId: string;
  moduleLabel: string;
  periodLabel: string;
  departmentScope: string;
  format: 'CSV' | 'XLSX' | 'PDF';
  requestedBy: string;
  requestedAt: string;
  status: 'Completed' | 'Processing' | 'Failed';
  rowCount: number;
  failureReason?: string;
  dataFreshnessAt: string;
}

export interface AuditEvent {
  id: string;
  tenantId: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  target: string;
  outcome: 'Allowed' | 'Denied' | 'Completed' | 'Failed';
  details: string;
}

export interface GlobalFilterState {
  periodId: ReportingPeriodId;
  department: string; // 'All' or specific dept
  comparePriorPeriod: boolean;
}
