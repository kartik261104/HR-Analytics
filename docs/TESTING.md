# Testing Strategy

Tests use Node.js built-in test runner (`node --test`) and cover unit, service, and HTTP API integration tests using an isolated in-memory persistence adapter (so tests run deterministically with or without a live `mongod` instance).

## Priority Test Coverage
1. **Authentication & Session Policy (`FR-AUTH-01/02/03/04`):**
   - Valid login returns JWT + user + tenant (`passwordHash` omitted).
   - Invalid email, bad password, or deactivated user returns uniform `401` generic error.
   - Sign-out invalidates token (`401` on subsequent request).
   - Inactive session past `sessionTimeoutMins` expires (`401 SESSION_EXPIRED`).
   - Password recovery returns uniform `200` regardless of whether email exists.
2. **Tenant Isolation (`FR-ORG-01`, `NFR-SEC-02`):**
   - Tenant A user querying employees/imports/exports/audit logs never sees Tenant B records.
   - Explicit cross-tenant probe or mismatched `tenantId` returns `403 TENANT_ISOLATION_VIOLATION` and creates an `AuditEvent`.
3. **RBAC, Department Scope & Salary Gating (`FR-EMP-03`, `FR-SAL-01/03/04`):**
   - `Department Manager` (`Engineering`) is locked to `Engineering`; passing `?department=Operations` or `?department=All` returns `403`.
   - `CEO / Management` cannot access `/analytics/employees` directory detail (`canViewEmployeeDetails: false`) and sees `aggregate` salary totals only (`employees` omitted on `/analytics/salary`).
   - `HR Analyst` (`hasSalaryPermission: false`) gets `403` on `/analytics/salary` and salary exports, and salary fields are stripped from employee detail responses.
   - Mixed currency guard blocks summation when incompatible currency/basis is triggered.
4. **Data Import & Quality (`FR-DATA-01..06`):**
   - Unsupported file extension or oversized file returns `400`.
   - Missing required CSV columns quarantines batch (`Rejected`).
   - Mixed valid/invalid/duplicate rows reconcile counts accurately (`submitted = accepted + rejected + duplicate`).
   - Duplicate `fileHash` re-submission returns existing job (`idempotentHit: true`) without duplicating records.
   - Row correction updates accepted/rejected counts and transitions status when remaining errors = 0.
5. **Reports, Exports & Subscription Gating (`FR-REP-01..06`, `FR-ADM-05`):**
   - Export without salary permission fails closed (`403`) and logs `permission_denied`.
   - Expired subscription blocks new exports (`403 SUBSCRIPTION_EXPIRED`) without deleting data.
   - Failed export job supports idempotent `Safe Retry` and produces downloadable CSV/XLSX/PDF with metadata headers.
6. **Admin & Audit (`FR-ADM-01/02`, `FR-ORG-02`):**
   - Duplicate invite email in same tenant returns `409`.
   - Deactivating a user revokes active sessions and prevents login.
   - Sensitive operations append audit records without leaking passwords/tokens/salaries.
