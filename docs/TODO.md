# Backend Implementation TODO

## Phase 1 — Context & Foundation
- [x] Inspect PRD, architecture diagram, and frontend codebase
- [x] Initialize `/docs` AI context files
- [x] Scaffold `backend/` directory, `package.json`, `.env.example`, config (`env.js`, `logger.js`, `database.js`)
- [x] Implement centralized error handling (`AppError`, `errorHandler`) and security middleware (`helmet`, `cors`, rate limiters)

## Phase 2 — Core Platform & Security
- [x] Define Mongoose schemas (`Tenant`, `User`, `Session`, `MetricGlossary`, `Employee`, `DepartmentMetric`, `MonthlyTrend`, `PerformanceCycle`, `ImportJob`, `ReportPreset`, `ExportJob`, `AuditEvent`, `SupportTicket`)
- [x] Implement repository layer with dual MongoDB / in-memory store support and strict `tenantId` scoping
- [x] Implement deterministic seed data matching Mumbai pilot datasets (`Sahyadri Precision Systems` & `Bandra FinServe Technologies`)
- [x] Implement Auth module (login, logout, session inactivity expiry, recovery, `/me`, gated demo persona switch)
- [x] Implement Tenant Isolation, RBAC, Department Scope, and Salary Gate middlewares + Audit Service

## Phase 3 — Analytics & Governance Modules
- [x] Workspace, Onboarding Setup, Settings & Subscription Entitlement endpoints
- [x] Analytics endpoints: Dashboard, Employees, Attendance, Performance, Attrition, Salary
- [x] Data Import & Validation endpoints (CSV/XLSX upload, schema validation, idempotency hash, row correction)
- [x] Reports, Presets & Controlled Exports (CSV/XLSX/PDF generation, metadata embedding, safe retry)
- [x] Admin & Audit endpoints (user list, invite duplicate guard, permissions, deactivate/reactivate, audit log query)
- [x] Metric Glossary & Support Ticket endpoints

## Phase 4 — Verification & Frontend Integration
- [x] Unit & API integration test suite (`backend/tests/`) covering auth, tenant isolation, RBAC, salary gating, imports, exports
- [x] Configure Vite `/api` proxy and connect frontend screens to live backend APIs
- [x] Update `README.md`, `CHANGELOG.md`, `TODO.md`, and run full lint/build/test verification

## Remaining (Production / Post-MVP Readiness)
- [ ] Provision production MongoDB Atlas cluster (`STORAGE_MODE=mongo`) and run end-to-end Mongo persistence smoke test
- [ ] Integrate external email delivery provider for user invitations & password recovery links (`FR-AUTH-04`)
- [ ] Integrate commercial payment gateway once pricing/billing cadence are approved (PRD Section 20.3)
