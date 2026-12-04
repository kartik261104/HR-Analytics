# API Contract (`/api/v1`)

All protected endpoints require `Authorization: Bearer <token>` (or session cookie), enforce tenant isolation from `req.auth.tenantId`, and return JSON envelopes:

- Success: `{ "success": true, "data": ... }`
- Error: `{ "success": false, "message": "...", "code": "...", "errors": [] }`

---

## Health & Auth

### `GET /api/v1/health`
- **Auth:** Public
- **Response (200):** `{ status: "ok", db: "connected" | "memory", timestamp }`

### `POST /api/v1/auth/login`
- **Auth:** Public (Rate-limited)
- **Request:** `{ email: string, password: string }`
- **Response (200):** `{ token: string, expiresAt: string, user: WorkspaceUser, tenant: TenantWorkspace }`
- **Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS` (generic message; never reveals existence/deactivation), `429 RATE_LIMITED`

### `POST /api/v1/auth/demo-login` *(Non-production / `ALLOW_DEMO_AUTH=true` only)*
- **Auth:** Public (Gated by `ALLOW_DEMO_AUTH`)
- **Request:** `{ userId: string }`
- **Response (200):** `{ token, expiresAt, user, tenant }`
- **Errors:** `403 DEMO_AUTH_DISABLED`, `401 INVALID_CREDENTIALS`

### `GET /api/v1/auth/demo-personas` *(Non-production / `ALLOW_DEMO_AUTH=true` only)*
- **Auth:** Public (Gated by `ALLOW_DEMO_AUTH`)
- **Response (200):** `{ users: SafeDemoUser[], tenants: SafeTenantSummary[] }`

### `POST /api/v1/auth/logout`
- **Auth:** Authenticated
- **Response (200):** `{ loggedOut: true }`

### `POST /api/v1/auth/recovery`
- **Auth:** Public (Rate-limited)
- **Request:** `{ email: string }`
- **Response (200):** `{ accepted: true, message: "If an active workspace account matches, recovery instructions have been sent." }`

### `GET /api/v1/auth/me`
- **Auth:** Authenticated
- **Response (200):** `{ user: WorkspaceUser, tenant: TenantWorkspace, session: { expiresAt, timeoutMins } }`

---

## Workspace, Onboarding & Settings

### `GET /api/v1/workspace`
- **Auth:** Authenticated
- **Response (200):** `{ tenant: TenantWorkspace, activeUserCount: number, readiness: { completedSteps, totalSteps, isReady } }`

### `PATCH /api/v1/workspace/setup-steps/:stepId`
- **Auth:** Authenticated (`canManageWorkspace`)
- **Request:** `{ completed?: boolean }`
- **Response (200):** `{ tenant: TenantWorkspace }`

### `PATCH /api/v1/workspace/settings`
- **Auth:** Authenticated (`canManageWorkspace`)
- **Request:** `{ sessionTimeoutMins?: 15|30|60, partialImportPolicy?: "accept-valid"|"quarantine", suppressionMinGroup?: 5|10 }`
- **Response (200):** `{ tenant: TenantWorkspace }`

### `PATCH /api/v1/workspace/subscription`
- **Auth:** Authenticated (`canManageWorkspace`)
- **Request:** `{ subscriptionStatus: "Active"|"Grace Period"|"Expired" }`
- **Response (200):** `{ tenant: TenantWorkspace }`

### `POST /api/v1/workspace/cross-tenant-probe`
- **Auth:** Authenticated
- **Request:** `{ targetTenantId: string }`
- **Response:** Always `403 TENANT_ISOLATION_VIOLATION` when `targetTenantId !== req.auth.tenantId` (audit-logged).

---

## Analytics Modules (`/api/v1/analytics/*`)

Common query params: `periodId` (`fy26_ytd | q4_2026 | q3_2026 | nov_2026 | empty_jan_2025`), `department` (`All` or dept name), `comparePrior` (`true|false`).
If `req.auth.departmentScope` is non-null and `department` differs (and is not omitted), returns `403 DEPARTMENT_SCOPE_VIOLATION`.

### `GET /api/v1/analytics/dashboard`
- **Auth:** Authenticated
- **Response (200):** `{ period, effectiveDepartment, isEmpty, kpis: { headcount, priorHeadcount, headcountDeltaPct, attendanceRate, missingAttendancePct, reviewCompletionPct, completedReviews, eligibleReviews, annualizedAttritionPct, attritionSuppressed, totalExits, payrollLakhs?, priorPayrollLakhs? }, headcountTrend, departmentBreakdown, attendanceBreakdown }`
  *(Note: `payrollLakhs` / `priorPayrollLakhs` omitted completely if `!user.hasSalaryPermission`.)*

### `GET /api/v1/analytics/employees`
- **Auth:** Authenticated
- **Query:** `periodId`, `department`, `status`, `location`, `search`, `includeUnclassified` (`true|false`), `page`, `limit`
- **Response (200):** `{ period, effectiveDepartment, isEmpty, summary: { totalHeadcount, fullTimeCount, contractCount, probationCount, onNoticeCount, unclassifiedCount }, departmentBreakdown, locations, canViewEmployeeDetails, employees: SafeEmployeeRecord[], pagination }`
  *(Note: `employees` is `[]` if `!user.canViewEmployeeDetails`; salary fields stripped unless `user.hasSalaryPermission && user.salaryDetailLevel === 'detailed'`.)*

### `GET /api/v1/analytics/employees/:id`
- **Auth:** Authenticated (`canViewEmployeeDetails`)
- **Response (200):** `{ employee: SafeEmployeeRecord }`
- **Errors:** `403 FORBIDDEN` (missing `canViewEmployeeDetails` or outside `departmentScope`), `404 NOT_FOUND`

### `GET /api/v1/analytics/attendance`
- **Auth:** Authenticated
- **Query:** `periodId`, `department`, `focusCategory` (`all|present|absence|missing`)
- **Response (200):** `{ period, effectiveDepartment, isEmpty, summary: { weightedPresent, weightedLeave, weightedAbsence, weightedMissing }, monthlyTrend, departmentRows }`

### `GET /api/v1/analytics/performance`
- **Auth:** Authenticated
- **Query:** `periodId`, `department`, `cycleId`
- **Response (200):** `{ period, effectiveDepartment, isEmpty, cycles, selectedCycle, summary: { totalEligible, totalCompleted, totalMissing, coveragePct }, ratings, departmentCoverage }`

### `GET /api/v1/analytics/attrition`
- **Auth:** Authenticated
- **Query:** `periodId`, `department`, `simulateSmallGroup` (`true|false`)
- **Response (200):** `{ period, effectiveDepartment, isEmpty, suppressionMinGroup, suppressed, summary: { annualizedAttrition, voluntaryExits, involuntaryExits, unknownExits, totalExits }, monthlyTrend, departmentBreakdown }`

### `GET /api/v1/analytics/salary`
- **Auth:** Authenticated (`hasSalaryPermission === true && salaryDetailLevel !== 'none'`)
- **Query:** `periodId`, `department`, `payBasis` (`Annual CTC | Monthly Gross`), `checkMixedCurrency` (`true|false`)
- **Response (200):** `{ period, effectiveDepartment, isEmpty, payBasis, detailLevel, mixedCurrencyBlocked, blockReason?, summary?: { totalPayrollLakhs, priorPayrollLakhs, meanCompensationInr, totalHeadcount }, monthlyTrend?, departmentPayroll?, employees?: SalaryEmployeeRecord[] }`
  *(Note: `employees` is omitted when `salaryDetailLevel === 'aggregate'`.)*
- **Errors:** `403 SALARY_ACCESS_DENIED` (audit logged)

---

## Data Import & Quality (`/api/v1/imports`)

### `GET /api/v1/imports`
- **Auth:** Authenticated (`canImportData`)
- **Response (200):** `{ jobs: ImportJob[] }`

### `POST /api/v1/imports`
- **Auth:** Authenticated (`canImportData`), Rate-limited, `multipart/form-data` (`file`, `datasetType`) OR JSON scenario (`{ scenario, datasetType }`)
- **Response (201 / 200 on idempotent duplicate):** `{ job: ImportJob, idempotentHit: boolean, tenantRefreshUpdated: boolean }`
- **Errors:** `400 INVALID_FILE_TYPE | FILE_TOO_LARGE | EMPTY_FILE`, `403 SUBSCRIPTION_EXPIRED | FORBIDDEN`

### `PATCH /api/v1/imports/:jobId/issues/:rowNumber/resolve`
- **Auth:** Authenticated (`canImportData`)
- **Request:** `{ correctedValue?: string }`
- **Response (200):** `{ job: ImportJob }`

---

## Reports & Exports (`/api/v1/reports`)

### `GET /api/v1/reports/preview`
- **Auth:** Authenticated (`canExportReports`)
- **Query:** `module`, `periodId`, `department`, `includeSalary`
- **Response (200):** `{ metadata, headers, rows, salaryIncluded }`
- **Errors:** `403 SALARY_ACCESS_DENIED` if `module === 'salary'` or `includeSalary === true` without permission (audit logged)

### `GET /api/v1/reports/presets`
- **Auth:** Authenticated (`canExportReports`)
- **Response (200):** `{ presets: ReportPreset[] }`

### `POST /api/v1/reports/presets`
- **Auth:** Authenticated (`canExportReports`)
- **Request:** `{ name, module, periodId, department, format, includeSalaryColumns }`
- **Response (201):** `{ preset: ReportPreset }`

### `DELETE /api/v1/reports/presets/:id`
- **Auth:** Authenticated (`canExportReports`)
- **Response (204)`

### `GET /api/v1/reports/exports`
- **Auth:** Authenticated (`canExportReports`)
- **Response (200):** `{ exports: ExportJob[] }`

### `POST /api/v1/reports/exports`
- **Auth:** Authenticated (`canExportReports`), Rate-limited
- **Request:** `{ module, periodId, department, format: "CSV"|"XLSX"|"PDF", includeSalary?: boolean, simulateTimeout?: boolean }`
- **Response (201 / 202):** `{ exportJob: ExportJob }`
- **Errors:** `403 SUBSCRIPTION_EXPIRED | SALARY_ACCESS_DENIED | DEPARTMENT_SCOPE_VIOLATION`, `422 EMPTY_EXPORT_RESULT`

### `POST /api/v1/reports/exports/:id/retry`
- **Auth:** Authenticated (`canExportReports`)
- **Response (200):** `{ exportJob: ExportJob }`

### `GET /api/v1/reports/exports/:id/download`
- **Auth:** Authenticated (`canExportReports`)
- **Response (200):** File stream (`text/csv`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, or `application/pdf`) with `Content-Disposition: attachment`

---

## Admin & Audit (`/api/v1/admin`)

### `GET /api/v1/admin/users`
- **Auth:** Authenticated (`canManageWorkspace`)
- **Response (200):** `{ users: WorkspaceUser[] }`

### `POST /api/v1/admin/users/invite`
- **Auth:** Authenticated (`canManageWorkspace`), Rate-limited
- **Request:** `{ name, email, role, departmentScope, hasSalaryPermission }`
- **Response (201):** `{ user: WorkspaceUser }`
- **Errors:** `409 DUPLICATE_USER_EMAIL`, `403 SEAT_LIMIT_REACHED`

### `PATCH /api/v1/admin/users/:id/permissions`
- **Auth:** Authenticated (`canManageWorkspace`)
- **Request:** `{ role?, departmentScope?, hasSalaryPermission?, salaryDetailLevel? }`
- **Response (200):** `{ user: WorkspaceUser }`

### `PATCH /api/v1/admin/users/:id/status`
- **Auth:** Authenticated (`canManageWorkspace`)
- **Request:** `{ status: "Active" | "Deactivated" }`
- **Response (200):** `{ user: WorkspaceUser }`
- **Errors:** `400 CANNOT_DEACTIVATE_SELF`

### `GET /api/v1/admin/audit-events`
- **Auth:** Authenticated (`canManageWorkspace`)
- **Query:** `outcome` (`All|Allowed|Completed|Denied|Failed`), `limit`, `page`
- **Response (200):** `{ auditEvents: AuditEvent[], pagination }`

---

## Glossary & Support

### `GET /api/v1/glossary`
- **Auth:** Authenticated
- **Query:** `module`, `search`
- **Response (200):** `{ glossary: MetricGlossaryEntry[], reportingPeriods: ReportingPeriodOption[] }`

### `POST /api/v1/support/tickets`
- **Auth:** Authenticated
- **Request:** `{ subject, module, description }`
- **Response (201):** `{ ticket: { id, ticketNumber, status, createdAt } }`
