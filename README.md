# Meridian HR Analytics

A multi-tenant, subscription-oriented MERN HR analytics workspace for workforce composition, attendance, performance, attrition, salary governance, data import validation, and controlled reporting.

## Tech Stack
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS (`src/`)
- **Backend:** Node.js (v24 ESM), Express.js Modular Monolith (`backend/`)
- **Database:** MongoDB (Mongoose ODM) with configurable `memory` mode for local/offline evaluation (`STORAGE_MODE=memory|mongo`)
- **Security:** Helmet, CORS, `express-rate-limit`, `scrypt` password hashing, JWT + server-side session inactivity/revocation tracking, tenant isolation, RBAC, department scope, and field-level salary gating

## Project Structure
- `src/` — React + TypeScript frontend SPA
- `backend/` — Express modular monolith API (`/api/v1`) and automated tests (`backend/tests/`)
- `docs/` — Persistent AI architecture, requirements, API contract, database, security, and decision logs
- `public/assets/aistudio/` — Product Requirements Document (PDF) and architecture blueprint

## Requirements
- Node.js >= 20 (tested on Node v24.22.0)
- MongoDB 7+ (optional in development when `STORAGE_MODE=memory`)

## Setup & Running Locally

### 1. Install Dependencies
```bash
npm install
cd backend
npm install
```

### 2. Configure Environment
Copy `backend/.env.example` to `backend/.env` and update values as needed:
- Set `STORAGE_MODE=mongo` and `MONGODB_URI` to connect to MongoDB, or keep `STORAGE_MODE=memory` for zero-setup local evaluation.
- Set a strong `JWT_SECRET` (mandatory in production).

### 3. Start Backend & Frontend
In terminal 1 (`backend/`):
```bash
npm run dev
```
Backend API listens on `http://localhost:5000` (`/api/v1/health`).

In terminal 2 (repo root):
```bash
npm run dev
```
Frontend Vite dev server listens on `http://localhost:3000` and proxies `/api` to `http://localhost:5000`.

## Testing & Verification
- **Backend tests (unit + integration):**
  ```bash
  cd backend
  npm test
  ```
- **Frontend type-check & production build:**
  ```bash
  npm run lint
  npm run build
  ```

## API & Context Documentation
See `docs/API_CONTRACT.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/SECURITY.md`, and `docs/DEPLOYMENT.md`.
