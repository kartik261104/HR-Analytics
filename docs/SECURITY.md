# Security Posture

Aligned with PRD Sections 12.1, 15, 18, and OWASP Top 10.

1. **Authentication & Password Hashing:**
   - Passwords hashed with Node `crypto.scrypt` + 16-byte random salt (`salt:hash`), verified via `crypto.timingSafeEqual`.
   - `passwordHash` has `select: false` on Mongoose `User` schema and is stripped in all serializer DTOs.
   - Generic invalid credential response (`Invalid email or password...`) on sign-in and uniform response on account recovery (`FR-AUTH-01`, `FR-AUTH-04`).
2. **Session Lifecycle:**
   - JWT signed with `JWT_SECRET` (HS256) containing `{ sub: userKey, tid: tenantId, jti, role }`.
   - Every authenticated request checks MongoDB/session store `Session`: rejects revoked tokens (`logout`, `deactivated` user) and sessions idle longer than `tenant.policies.sessionTimeoutMins` (`401 SESSION_EXPIRED`).
3. **Tenant Isolation (`FR-ORG-01` / `NFR-SEC-02`):**
   - `req.auth.tenantId` is derived solely from verified JWT/session + active user record.
   - Any request supplying a conflicting `tenantId` in params/query/body is rejected (`403`) and logged to `AuditEvent`.
   - All repository queries inject `{ tenantId: req.auth.tenantId }`.
4. **RBAC, Department Scope & Salary Field-Level Security:**
   - Permission evaluation fails closed (`403`).
   - `Department Manager` scope is enforced server-side (`departmentScope`); query manipulation attempting to access `'All'` or another department returns `403` and logs an audit event.
   - Salary endpoints and salary fields on employee records/exports require `hasSalaryPermission === true`; `salaryDetailLevel === 'aggregate'` strictly blocks individual employee compensation records.
5. **HTTP & Abuse Protection:**
   - `helmet` security headers (`X-Content-Type-Options`, `X-Frame-Options`, etc.) and strict `CORS` allowlist (`FRONTEND_ORIGIN`).
   - Rate limiting on `/api/v1/auth/*`, `/api/v1/admin/users/invite`, `/api/v1/imports`, and `/api/v1/reports/exports`.
   - Body size limit (`1mb` JSON) and file upload restrictions (`.csv`/`.xlsx` extension + MIME + `15 MB` max size).
6. **Secrets & Logging Hygiene:**
   - All secrets (`JWT_SECRET`, `MONGODB_URI`) loaded from environment variables; no secrets in source code.
   - Logger and AuditEvent service never record `password`, `passwordHash`, `authorization` headers, JWT tokens, or raw employee salary figures.
