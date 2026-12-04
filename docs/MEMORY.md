# PROJECT MEMORY

## Current State
- **Backend Status:** Complete and verified (`13/13` unit + HTTP integration tests passing; live `src/server.js` startup + `/api/v1/health` probe verified).
- **Current Module:** MVP Backend Complete.
- **Current Implementation Phase:** Phase 1 — MVP Ready (awaiting live MongoDB instance for `STORAGE_MODE=mongo` smoke test).

## Completed
- `/docs` AI context system (15 files including `MEMORY.md`, `CONTEXT.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `DATABASE.md`, `DECISIONS.md`, `BUSINESS_RULES.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `VALIDATION.md`, `TESTING.md`, `DEPLOYMENT.md`, `CHANGELOG.md`, `TODO.md`).
- Express modular monolith (`backend/src/*`): config, dual Mongo/Memory repositories, 13 Mongoose schemas, seed data, `scrypt` + JWT + `Session` auth, tenant isolation, RBAC/scope/salary gating, audit logging, all 7 analytics modules, CSV/XLSX import validation, CSV/XLSX/PDF report exports, admin, glossary, and support tickets.
- Frontend integration: Vite `/api` proxy (`vite.config.ts`), `src/api/client.ts`, `App.tsx`, `SignInScreen.tsx`, `DataImportScreen.tsx` (uploads, scenarios, row resolution), `ReportsScreen.tsx` (preview, presets, exports, retries, CSV/XLSX/PDF downloads), `AdminScreen.tsx`, `SettingsScreen.tsx`, `GlossaryScreen.tsx`.
- Verification: `cd backend && npm test` (`13/13` passed), live `node src/server.js` health check (`200 OK`), `npm run lint` (`0` errors), `npm run build` (`dist/` built).

## In Progress
- None (all known MVP backend requirements implemented).

## Important Decisions
- **DEC-001:** ESM `.js` modular monolith in `backend/`.
- **DEC-002:** JWT + server-side `Session` tracking for revocation and inactivity expiry.
- **DEC-003:** Strict `req.auth.tenantId` scoping; explicit cross-tenant probes return `403` + audit event.
- **DEC-005:** `ALLOW_DEMO_AUTH=true` gates Quick Persona endpoints in non-production.
- **DEC-007:** `STORAGE_MODE=memory` fallback alongside Mongoose `mongo` mode.

## Important Constraints
- Never expose `passwordHash`, JWT secrets, or unauthorized salary values.
- Never coerce missing attendance or unreviewed performance records to zero/low.
- Never sum mixed currencies or incompatible pay bases (`FR-SAL-03`).
- `mongod` is not installed locally; `STORAGE_MODE=mongo` requires `MONGODB_URI` pointing to a running MongoDB server.

## Known Issues
- None in implemented code. Windows sandbox blocks `127.0.0.1` port binding unless tests run outside sandbox (`BypassSandbox: true`).

## Next Actions
- Connect `STORAGE_MODE=mongo` + `MONGODB_URI` in staging/production and run persistence smoke test.
- Wire external email provider (invites/recovery) and billing gateway when commercial decisions are finalized.

## Important Files
- `backend/src/app.js` & `backend/src/server.js` — Express app & server entrypoint
- `backend/src/middlewares/authenticate.js` & `authorize.js` — Session, tenant isolation, RBAC, scope, salary guards
- `backend/src/repositories/seedData.js` & `memoryStore.js` — Pilot tenants & memory repository store
- `backend/src/services/*` — Core business rules for auth, workspace, analytics, imports, reports, admin, glossary
- `src/api/client.ts` & `src/App.tsx` — Frontend API client & state sync
