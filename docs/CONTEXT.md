# Project Context — Meridian HR Analytics

- **Project Name:** Meridian HR Analytics Dashboard
- **Project Purpose:** Web-based, multi-tenant, subscription-oriented HR analytics workspace consolidating employee, attendance, performance, attrition, salary, data import, and controlled reporting into one governed view.
- **Target Users:** HR Managers, CEO / Company Management, Department Managers, HR Analysts, and Workspace Admins (initial market focus: Mumbai, India; English-first; `Asia/Kolkata` IST; INR default).
- **Core Modules:**
  1. Authentication, Session & Onboarding Setup
  2. HR Dashboard (Executive Overview & Drill-down)
  3. Employee Analytics
  4. Attendance Analytics
  5. Performance Analytics
  6. Attrition Analytics
  7. Salary Analytics (Explicitly Permission-Gated)
  8. Data Management & Import Validation
  9. Reports & Controlled Exports
  10. User/Role Administration & Audit Trail
  11. Metric Glossary & Support Requests
  12. Workspace Policies & Subscription Entitlements
- **Technology Stack:** MERN stack — MongoDB (Mongoose), Express.js, React 19 + Vite + Tailwind CSS, Node.js (v24 ESM).
- **Backend Architecture:** Modular Monolith (`Node.js / Express`) with layered separation (`routes → middlewares → controllers → services → repositories → models`) plus in-process background job runners for idempotent imports and exports.
- **Database:** MongoDB with tenant-scoped collections separating Platform Data (`tenants`, `users`, `metric_glossary`) and Tenant Data (`employees`, `monthly_trends`, `department_stats`, `attendance_summaries`, `performance_cycles`, `import_jobs`, `report_presets`, `export_jobs`, `audit_events`, `support_tickets`).
- **Authentication Strategy:** Email + password (`scrypt` salted hash) issuing signed JWT access tokens (`Authorization: Bearer` + optional `httpOnly` cookie), configurable inactivity timeout (`sessionTimeoutMins`), and secure sign-out via token revocation/session tracking.
- **Authorization Strategy:** Fail-closed server-side enforcement on every protected request: Tenant Context (`req.auth.tenantId`), RBAC (`role`), Department Scope (`departmentScope`), explicit Salary Permission (`hasSalaryPermission` + `salaryDetailLevel`), and feature flags (`canViewEmployeeDetails`, `canImportData`, `canExportReports`, `canManageWorkspace`).
- **Important Integrations:** MVP uses manual CSV/XLSX upload validation and first-party audit/event storage; external HRMS/payroll/email/payment-gateway integrations are out of P0 critical path and abstracted behind service interfaces.
- **Current Implementation Status:** Frontend prototype complete with mock data (`src/data/hrMockData.ts`); backend context documentation initialized; backend implementation starting.
- **Current Development Phase:** Phase 1 — MVP Backend Foundation & API Implementation.
- **Important Constraints:**
  - Never expose `passwordHash`, JWT secrets, or unauthorized salary/employee data.
  - Never coerce missing/blank/invalid data into zero (`FR-ATT-03`, `FR-DATA-02`, `FR-PERF-02`).
  - Never sum incompatible currencies or pay bases (`FR-SAL-03`).
  - No predictive/automated employment decisions (`FR-PERF-05`, `FR-ATTR-05`).
