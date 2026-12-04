# Changelog

## [2026-12-04]
### Added
- Created persistent AI context documentation under `/docs` (`CONTEXT.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `DATABASE.md`, `DECISIONS.md`, `BUSINESS_RULES.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `VALIDATION.md`, `TESTING.md`, `DEPLOYMENT.md`, `CHANGELOG.md`, `TODO.md`).
- Scaffolded `backend/` Express modular monolith (`config/`, `models/`, `repositories/`, `services/`, `controllers/`, `routes/`, `middlewares/`, `validators/`, `constants/`, `utils/`).
- Implemented JWT + `Session` authentication (`scrypt` password hashing, inactivity timeout, logout revocation, non-disclosing recovery, gated demo persona switching).
- Implemented server-side tenant isolation, RBAC, department scope enforcement, field-level salary gating, and append-only audit logging.
- Implemented analytics APIs for Dashboard, Employees, Attendance, Performance, Attrition, and Salary.
- Implemented Data Import CSV/XLSX validation, idempotency (`fileHash`), partial policy handling, and row correction.
- Implemented Reports & Exports (preview, presets, CSV/XLSX/PDF generation with freshness metadata, safe retry, and subscription expiration gating).
- Implemented Admin user invite/permissions/status management, Metric Glossary, and Support Tickets.
- Added unit and HTTP integration test suites (`backend/tests/unit/services.test.js`, `backend/tests/integration/api.test.js`), including real XLSX upload/download verification.
- Connected Vite frontend (`vite.config.ts` proxy, `src/api/client.ts`, `App.tsx`, and screen actions) to backend `/api/v1` endpoints.
- Added `/docs/MEMORY.md` working memory checkpoint.
