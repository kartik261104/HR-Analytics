# Backend Requirements Traceability

Derived strictly from `public/assets/aistudio/HR_Analytics_Dashboard_PRD_c31c26d8.pdf` and observed frontend expectations (`src/types/hr.ts`, `src/App.tsx`, `src/components/screens/*`).

## Authentication, Onboarding & Tenant Isolation

| ID | Description | Source | Priority | Backend Impact | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| REQ-001 | Invited/active users sign in with credentials; invalid credentials return a generic error; protected routes require valid session. | FR-AUTH-01 | P0 | `POST /api/v1/auth/login`, `User` model, `scrypt` password check, JWT + session record | Implemented |
| REQ-002 | Secure sign-out invalidates active session token so subsequent requests fail closed. | FR-AUTH-02 | P0 | `POST /api/v1/auth/logout`, `Session` revocation / token jti check | Implemented |
| REQ-003 | Inactive sessions expire per configurable workspace `sessionTimeoutMins`. | FR-AUTH-03 | P0 | Session `lastActivityAt` + `expiresAt` validation in auth middleware | Implemented |
| REQ-004 | Account recovery request accepts email without disclosing whether account exists. | FR-AUTH-04 | P1 | `POST /api/v1/auth/recovery` returning uniform 200 response + audit event | Implemented |
| REQ-005 | Every user and dataset belongs to one tenant; cross-tenant access via URL/params/body is rejected server-side and audited. | FR-ORG-01, NFR-SEC-02 | P0 | Tenant isolation middleware + `tenantId` filter in all repositories | Implemented |
| REQ-006 | Authorized admins invite, deactivate/reactivate, and manage workspace users without duplicate active/invited emails per tenant. | FR-ORG-02 | P0 | `GET/POST /api/v1/admin/users`, `PATCH /api/v1/admin/users/:id/status`, unique partial index | Implemented |
| REQ-007 | Track initial workspace setup steps and data readiness state before marking analytics current. | FR-ONB-01, FR-ONB-02 | P0 | `GET /api/v1/workspace`, `PATCH /api/v1/workspace/setup-steps/:stepId` | Implemented |

## Data Import & Quality Validation

| ID | Description | Source | Priority | Backend Impact | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| REQ-008 | Accept `.csv`/`.xlsx` uploads up to 15 MB; reject unsupported/oversized files with clear reason. | FR-DATA-01 | P0 | Upload middleware (`multer` memory/temp limits) + `POST /api/v1/imports` | Implemented |
| REQ-009 | Validate required headers and row field formats; missing headers quarantine entire batch; never coerce invalid rows. | FR-DATA-02 | P0 | Import validator service + `ImportJob` row issues | Implemented |
| REQ-010 | Return reconciled import summary (`submittedRows`, `acceptedRows`, `rejectedRows`, `duplicateRows`, `warningRows`) and row-level issues. | FR-DATA-03 | P0 | `ImportJob` schema + `GET /api/v1/imports` | Implemented |
| REQ-011 | Prevent duplicate import processing via tenant-scoped `fileHash` idempotency check. | FR-DATA-04, NFR-REL-01 | P0 | Unique `(tenantId, fileHash)` check returning existing `ImportJob` | Implemented |
| REQ-012 | Record dataset source label and last successful refresh timestamp on tenant workspace upon publication. | FR-DATA-05 | P0 | Update `Tenant.lastRefreshedAt` and `Tenant.sourceLabel` | Implemented |
| REQ-013 | Allow authorized users to correct and re-validate rejected rows on an existing import job while preserving audit history. | FR-DATA-06 | P1 | `PATCH /api/v1/imports/:jobId/issues/:rowNumber/resolve` | Implemented |
| REQ-014 | Flag incomplete historical coverage on reporting periods and trend points instead of implying missing periods are zero. | FR-DATA-07 | P0 | `hasPartialHistory`, `historyCaveat`, `isPartialHistory` fields in period/trend responses | Implemented |

## Seven Analytics Modules

| ID | Description | Source | Priority | Backend Impact | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| REQ-015 | HR Dashboard overview scoped by tenant, period, department scope, and salary permission; supports prior-period comparison. | FR-DASH-01..06 | P0/P1 | `GET /api/v1/analytics/dashboard` | Implemented |
| REQ-016 | Employee Analytics summarizes headcount by department/status, filters directory, enforces `canViewEmployeeDetails`, and discloses `Unclassified` (`department: null`). | FR-EMP-01..04 | P0/P1 | `GET /api/v1/analytics/employees`, `GET /api/v1/analytics/employees/:id` | Implemented |
| REQ-017 | Attendance Analytics computes weighted rates and separates `Missing / Unlogged` from `Recorded Absence`. | FR-ATT-01..05 | P0/P1 | `GET /api/v1/analytics/attendance` | Implemented |
| REQ-018 | Performance Analytics returns cycle distributions and department coverage, excluding missing reviews from denominator and omitting automated recommendations. | FR-PERF-01..05 | P0 | `GET /api/v1/analytics/performance` | Implemented |
| REQ-019 | Attrition Analytics summarizes exits (voluntary/involuntary/unknown), enforces small-group suppression (`n < minGroup`), and preserves unknown exit reasons. | FR-ATTR-01..05 | P0/P1 | `GET /api/v1/analytics/attrition` | Implemented |
| REQ-020 | Salary Analytics strictly requires `hasSalaryPermission`; enforces `aggregate` vs `detailed` granularity; blocks summing mixed currencies or pay bases. | FR-SAL-01..05 | P0/P1 | `GET /api/v1/analytics/salary` | Implemented |

## Reports, Exports, Governance & Settings

| ID | Description | Source | Priority | Backend Impact | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| REQ-021 | Generate authorized reports with embedded metadata (freshness, period, scope, actor), identical RBAC/salary enforcement, idempotent retry, and CSV/XLSX/PDF download. | FR-REP-01..05 | P0 | `GET/POST /api/v1/reports/exports`, `POST /api/v1/reports/exports/:id/retry`, `GET /api/v1/reports/exports/:id/download` | Implemented |
| REQ-022 | Save, list, and delete reusable report filter presets scoped to tenant and permissions. | FR-REP-06 | P1 | `GET/POST/DELETE /api/v1/reports/presets` | Implemented |
| REQ-023 | Administer roles, department scope, salary permission, and view tenant audit events. | FR-ADM-01..02, Sec 18 | P0 | `PATCH /api/v1/admin/users/:id`, `GET /api/v1/admin/audit-events` | Implemented |
| REQ-024 | Serve governed metric glossary entries with search/module filter. | FR-ADM-03 | P0 | `GET /api/v1/glossary` | Implemented |
| REQ-025 | Display and update workspace subscription entitlement status (`Active`, `Grace Period`, `Expired`) and security/analytics policies; gate exports when Expired. | FR-ADM-04..05 | P1 | `PATCH /api/v1/workspace/settings`, `PATCH /api/v1/workspace/subscription` | Implemented |
| REQ-026 | Submit product support/discrepancy requests without copying raw salary values into logs. | FR-ADM-06 | P1 | `POST /api/v1/support/tickets` | Implemented |
| REQ-027 | ASSUMPTION: Support optional non-production demo persona switching matching `WorkspaceShell` / `SignInScreen` evaluation UI, disabled when `ALLOW_DEMO_AUTH=false`. | Frontend UI (`SignInScreen.tsx`) | P1 | `GET /api/v1/auth/demo-personas`, `POST /api/v1/auth/demo-login` | Implemented |
