# Deployment & Environment Guide

## Environment Variables (`backend/.env.example`)
- `NODE_ENV`: `development` | `test` | `production`
- `PORT`: API HTTP port (default `5000`)
- `MONGODB_URI`: MongoDB connection string (e.g., `mongodb://127.0.0.1:27017/meridian_hr_analytics` or Atlas SRV URI)
- `STORAGE_MODE`: `mongo` (default when `MONGODB_URI` is set) or `memory` (for local evaluation/testing without a MongoDB daemon)
- `JWT_SECRET`: Strong HMAC secret for signing JWT access tokens (required in production)
- `JWT_EXPIRES_IN`: Max token lifetime (default `8h`)
- `FRONTEND_ORIGIN`: Allowed CORS origin (default `http://localhost:3000`)
- `ALLOW_DEMO_AUTH`: `'true'` in local/evaluation environments to enable Quick Persona switching; MUST be `'false'` in production
- `RATE_LIMIT_WINDOW_MS`: Rate-limit window in ms (default `900000`)
- `RATE_LIMIT_MAX_AUTH`: Max auth requests per window (default `50`)
- `SEED_ON_BOOT`: `'true'` to seed sample Mumbai pilot tenants/users/metrics if empty (development/demo only)
- `LOG_LEVEL`: `info` | `warn` | `error` | `debug`

## Local Development
1. Copy `backend/.env.example` to `backend/.env` and set `JWT_SECRET` (and `MONGODB_URI` if running MongoDB).
2. Install backend dependencies: `cd backend && npm install`
3. Start backend API: `npm run dev` (listens on `http://localhost:5000`)
4. From repo root, start Vite frontend: `npm run dev` (listens on `http://localhost:3000`, proxying `/api` to `http://localhost:5000`)

## Production Start
- Build frontend (`npm run build` in root).
- Run backend (`npm start` in `backend/`), optionally serving static frontend or placing behind Nginx/Cloud Run HTTPS reverse proxy.
- Health probe: `GET /api/v1/health` returns `200 OK` with DB/storage readiness state.
