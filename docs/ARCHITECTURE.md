# Backend Architecture

Derived from `public/assets/aistudio/Screenshot_3-12-2026_141936_chatgpt.com_78ff7ef7.jpeg` (Production Architecture Blueprint).

## System Layers

1. **Client (`React Web Application`):** React 19 SPA (`src/`) serving HR Manager, CEO / Management, Department Manager, HR Analyst, and Workspace Admin personas.
2. **Edge & API Security:** Helmet security headers, strict CORS, JSON body size limits, express-rate-limit on auth/invite/import/export endpoints, and request correlation logging.
3. **Tenant Isolation & Authorization Middleware:**
   - `authenticate`: Verifies JWT access token and active `Session` (checks inactivity timeout & revocation), attaches `req.auth = { userId, tenantId, role, departmentScope, permissions }`.
   - `enforceTenantIsolation`: Rejects any explicit `tenantId` in params/query/body that mismatches `req.auth.tenantId` (`403` + audit event).
   - `requirePermission(...)` / `requireSalaryAccess(...)`: Fail-closed RBAC and field-level checks.
4. **Node.js / Express Modular Monolith (`/api/v1`):**
   - `auth` — Sign-in, sign-out, session refresh/me, account recovery, gated demo-persona switch
   - `workspace` — Tenant profile, setup steps, policies, subscription entitlements
   - `analytics` — Dashboard, Employees, Attendance, Performance, Attrition, Salary
   - `imports` — Dataset upload, CSV/XLSX validation, idempotency, row correction
   - `reports` — Authorized preview, preset CRUD, export jobs, safe retry, file download
   - `admin` — User directory, invites, role/scope/salary permission updates, audit log query
   - `glossary` — Governed metric definitions and support ticket submission
5. **Data Persistence (MongoDB via Mongoose):**
   - **Platform Data:** `tenants`, `users`, `sessions`, `metric_glossary`
   - **Tenant Data:** `employees`, `department_stats`, `monthly_trends`, `attendance_summaries`, `performance_cycles`, `import_jobs`, `report_presets`, `export_jobs`, `audit_events`, `support_tickets`
6. **Background Processing & Storage:**
   - In-process asynchronous job runner / queue abstraction for import validation and export artifact generation (CSV/XLSX/PDF buffers stored in private local artifact directory or object storage adapter) with idempotency keys and retry state transitions.
7. **Supporting Cross-Cutting Layers:**
   - Structured JSON logger (redacting passwords, tokens, and salary figures)
   - Immutable-style append-only `AuditEvent` service
   - `/api/v1/health` readiness/liveness probe

## Request Flow

```text
React Frontend
   ↓
Edge Security (Helmet · CORS · Rate Limit · Request ID)
   ↓
Authentication & Session Expiry Middleware
   ↓
Tenant Isolation & RBAC / Scope / Salary Guard Middleware
   ↓
Route → Validator → Controller → Service → Repository → MongoDB
                                     ↓
                          Audit Logger & Job Queue
```
