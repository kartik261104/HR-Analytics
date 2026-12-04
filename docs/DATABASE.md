# Database Design (MongoDB / Mongoose)

Derived from PRD Section 14, Architecture Diagram (`Platform Data` vs `Tenant Data`), and `src/types/hr.ts`.

## Collections

### Platform Data
1. **`tenants`** (`Tenant`)
   - `tenantKey` (`string`, unique, e.g., `tenant_sahyadri`), `name`, `industry`, `city`, `timezone` (default `'Asia/Kolkata (IST)'`), `currency` (`'INR'`), `planName`, `seatLimit` (`number`), `subscriptionStatus` (`'Active' | 'Grace Period' | 'Expired'`), `lastRefreshedAt`, `sourceLabel`, `departments` (`string[]`), `setupSteps` (`[{ id, title, description, completed, required, targetScreen }]`), `policies` (`{ sessionTimeoutMins, partialImportPolicy, suppressionMinGroup }`), `timestamps`.
2. **`users`** (`User`)
   - `userKey` (`string`, unique), `tenantId` (`string`, indexed), `name`, `email` (`string`, lowercase), `passwordHash` (`string`, `select: false`), `role` (`'HR Manager' | 'CEO / Management' | 'Department Manager' | 'HR Analyst' | 'Workspace Admin'`), `status` (`'Active' | 'Invited' | 'Deactivated'`), `departmentScope` (`string | null`), `hasSalaryPermission` (`boolean`), `salaryDetailLevel` (`'none' | 'aggregate' | 'detailed'`), `canViewEmployeeDetails`, `canImportData`, `canExportReports`, `canManageWorkspace`, `lastLoginAt`, `timestamps`.
   - **Indexes:** `{ tenantId: 1, email: 1 }` (unique partial index where `status !== 'Deactivated'`), `{ tenantId: 1, status: 1 }`.
3. **`sessions`** (`Session`)
   - `jti` (`string`, unique), `userId` (`string`, indexed), `tenantId` (`string`, indexed), `authMethod` (`string`), `lastActivityAt` (`Date`), `expiresAt` (`Date`), `revokedAt` (`Date | null`), `ipAddress`, `userAgent`.
   - **Indexes:** TTL index on `expiresAt`, `{ userId: 1, revokedAt: 1 }`.
4. **`metric_glossary`** (`MetricGlossary`)
   - `metricKey` (`string`, unique), `name`, `module`, `definition`, `formula`, `numerator`, `denominator`, `unit`, `exclusions`, `caveats`, `version`, `signedOffBy`.

### Tenant Data (All strictly include `tenantId` indexed)
5. **`employees`** (`Employee`)
   - `tenantId` (`string`, indexed), `employeeCode` (`string`), `name`, `roleTitle`, `department` (`string | null`), `status` (`'Active' | 'Probation' | 'On Notice' | 'Exited'`), `employmentType` (`'Full-time' | 'Contract'`), `location`, `joinDate`, `tenureMonths`, `managerName`, `annualCtcInr`, `monthlyGrossInr`, `currency` (`'INR' | 'USD'`), `payBasis` (`'Annual CTC' | 'Monthly Gross'`), `sourceImportJobId`, `timestamps`.
   - **Indexes:** `{ tenantId: 1, employeeCode: 1 }` unique, `{ tenantId: 1, department: 1, status: 1 }`.
6. **`department_metrics`** (`DepartmentMetric`)
   - `tenantId`, `periodId`, `department`, `activeHeadcount`, `priorHeadcount`, `fullTime`, `contract`, `probation`, `onNotice`, `avgTenureMonths`, `annualPayrollLakhs`, `priorPayrollLakhs`, `medianCtcLakhs`, `attritionRate`, `voluntaryExits`, `involuntaryExits`, `unknownExits`, `presentPct`, `approvedLeavePct`, `recordedAbsencePct`, `missingUnloggedPct`, `priorPresentPct`.
   - **Indexes:** `{ tenantId: 1, periodId: 1, department: 1 }` unique.
7. **`monthly_trends`** (`MonthlyTrend`)
   - `tenantId`, `periodId`, `monthOrder`, `month`, `headcount`, `hires`, `exits`, `voluntaryExits`, `involuntaryExits`, `unknownExits`, `attendanceRate`, `missingAttendancePct`, `attritionRate`, `payrollCostLakhs`, `isPartialHistory`.
   - **Indexes:** `{ tenantId: 1, periodId: 1, monthOrder: 1 }`.
8. **`performance_cycles`** (`PerformanceCycle`)
   - `tenantId`, `cycleKey`, `name`, `period`, `status` (`'Completed' | 'In Progress'`), `eligibleEmployees`, `completedReviews`, `missingReviews`, `scaleDefinition`, `ratings` (`[{ ratingLabel, scoreBand, count }]`), `departmentCoverage` (`[{ department, eligible, completed, missing, avgRating }]`).
   - **Indexes:** `{ tenantId: 1, cycleKey: 1 }` unique.
9. **`import_jobs`** (`ImportJob`)
   - `jobKey` (`string`, unique), `tenantId` (`string`, indexed), `fileName`, `fileHash`, `datasetType`, `uploadedBy`, `uploadedByUserId`, `uploadedAt`, `status` (`'Published' | 'Accepted Partial' | 'Rejected' | 'Validating'`), `submittedRows`, `acceptedRows`, `rejectedRows`, `duplicateRows`, `warningRows`, `issues` (`[{ rowNumber, employeeCode, field, severity, message, rawValue, resolved }]`), `timestamps`.
   - **Indexes:** `{ tenantId: 1, fileHash: 1 }` unique (idempotency), `{ tenantId: 1, createdAt: -1 }`.
10. **`report_presets`** (`ReportPreset`)
    - `presetKey` (`string`, unique), `tenantId`, `name`, `module`, `periodId`, `department`, `format`, `includeSalaryColumns`, `createdBy`, `createdByUserId`, `createdAtLabel`, `timestamps`.
    - **Indexes:** `{ tenantId: 1, createdAt: -1 }`.
11. **`export_jobs`** (`ExportJob`)
    - `jobKey` (`string`, unique), `tenantId`, `module`, `moduleLabel`, `periodId`, `periodLabel`, `departmentScope`, `format`, `includeSalary`, `requestedBy`, `requestedByUserId`, `requestedAt`, `status` (`'Completed' | 'Processing' | 'Failed'`), `rowCount`, `failureReason`, `dataFreshnessAt`, `artifactContent` (or `artifactPath`), `idempotencyKey`, `timestamps`.
    - **Indexes:** `{ tenantId: 1, createdAt: -1 }`.
12. **`audit_events`** (`AuditEvent`)
    - `eventKey` (`string`, unique), `tenantId`, `timestamp`, `actorUserId`, `actorName`, `actorRole`, `action`, `target`, `outcome` (`'Allowed' | 'Denied' | 'Completed' | 'Failed'`), `details`, `createdAt`.
    - **Indexes:** `{ tenantId: 1, createdAt: -1 }`, `{ tenantId: 1, outcome: 1 }`.
13. **`support_tickets`** (`SupportTicket`)
    - `ticketNumber` (`string`, unique), `tenantId`, `submittedByUserId`, `submittedByEmail`, `subject`, `module`, `description`, `status` (`'Open' | 'In Review' | 'Resolved'`), `timestamps`.

## Soft Deletion & Retention
- Users use `status: 'Deactivated'` rather than hard deletion so historical audit references (`actorName`, `uploadedBy`, `requestedBy`) remain intact.
- Audit events are append-only (`AuditEvent` exposes no update or delete endpoints).
