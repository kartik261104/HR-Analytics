# Architecture Decision Log

## DEC-001
- **Decision:** Implement the backend as an ESM Node.js + Express.js modular monolith inside `backend/` using Mongoose for MongoDB.
- **Why:** Matches the PRD technology constraint (MERN), the architecture diagram ("Node.js / Express Modular Monolith"), and Section 18 directory layout without adding build-step complexity.
- **Alternatives considered:** TypeScript separate compile pipeline (`tsc`), microservices per analytics module.
- **Impact:** Fast iteration, native `node --test` execution on Node 24, clean separation from frontend `src/`, and straightforward horizontal scaling behind a load balancer.
- **Date:** 2026-12-04

## DEC-002
- **Decision:** Use JWT access tokens backed by a server-side `Session` collection in MongoDB (tracking `jti`, `lastActivityAt`, `expiresAt`, and `revokedAt`).
- **Why:** Pure stateless JWTs cannot enforce configurable inactivity timeouts (`FR-AUTH-03`) or immediate token revocation on sign-out (`FR-AUTH-02`) and user deactivation (`FR-ORG-02`).
- **Alternatives considered:** Pure stateless JWT (fails FR-AUTH-02/03), Express cookie-session with connect-mongo.
- **Impact:** Every protected request verifies JWT signature and active non-expired `Session`, updating `lastActivityAt` with throttling.
- **Date:** 2026-12-04

## DEC-003
- **Decision:** Enforce tenant isolation and department scope strictly from `req.auth` server-side, and explicitly reject mismatched `tenantId` parameters with HTTP `403` + `cross_tenant_access_blocked` audit event.
- **Why:** Satisfies `FR-ORG-01`, `NFR-SEC-02`, and frontend `WorkspaceShell` cross-tenant test flow.
- **Alternatives considered:** Silently ignoring client-supplied `tenantId` (would not log attempted tampering).
- **Impact:** Repositories always inject `tenantId: req.auth.tenantId`; explicit cross-tenant probes return `403` and create an audit record.
- **Date:** 2026-12-04

## DEC-004
- **Decision:** Support both `CSV` (real generated UTF-8 CSV with metadata header) and `XLSX`/`PDF` structured export generation using lightweight in-process generators without heavy headless browser dependencies.
- **Why:** Keeps MVP dependencies lean while fulfilling `FR-REP-02` and `FR-REP-03` across all three formats offered in `ReportsScreen.tsx`.
- **Alternatives considered:** Puppeteer/Chromium for PDF (heavy binary dependency).
- **Impact:** CSV, XLSX (valid SpreadsheetML/XLSX package or minimal OOXML zip), and PDF (clean structured PDF 1.4 generator) work reliably offline and in containers.
- **Date:** 2026-12-04

## DEC-005
- **Decision:** Gate the frontend's "Quick Persona & Tenant Access" (`SignInScreen.tsx` / `WorkspaceShell.tsx`) behind `ALLOW_DEMO_AUTH=true` in `.env`, while always keeping real email+password verification (`scrypt`) active on `POST /api/v1/auth/login`.
- **Why:** Preserves production security (`FR-AUTH-01`) while supporting immediate persona/RBAC evaluation in development/pilot demos.
- **Alternatives considered:** Disabling quick persona switch completely (breaks existing frontend evaluation UX) or omitting passwords (insecure in production).
- **Impact:** Demo endpoints return `403` when `ALLOW_DEMO_AUTH` is `false`.
- **Date:** 2026-12-04

## DEC-006
- **Decision:** Use Node.js built-in `crypto.scrypt` with per-user random salt and `crypto.timingSafeEqual` for password hashing, and custom middleware validation schemas instead of heavy external ORM/auth frameworks.
- **Why:** Zero native binary compilation issues on Windows, strong cryptographic guarantees, and minimal dependency footprint.
- **Alternatives considered:** `bcrypt` (native build issues on some Windows setups), `argon2`.
- **Impact:** Reliable cross-platform password hashing in standard Node.js.
- **Date:** 2026-12-04

## DEC-007
- **Decision:** Implement an automatic in-memory fallback store adapter or repository test harness only for unit/integration tests when `MONGODB_URI` is not running locally, while using Mongoose models as the primary persistence layer.
- **Why:** `mongod` is not pre-installed in the current local environment; Mongoose models + repositories remain production-ready for MongoDB Atlas/Docker/local `mongod`, while tests can run deterministically anywhere.
- **Alternatives considered:** Requiring live `mongod` for all tests (would block CI/local verification without MongoDB daemon).
- **Impact:** Repositories encapsulate Mongoose access cleanly so unit/integration tests can verify controllers, services, RBAC, tenant isolation, and validation without live daemon dependency.
- **Date:** 2026-12-04
