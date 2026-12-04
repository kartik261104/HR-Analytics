import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const jwtSecret =
  process.env.JWT_SECRET ||
  (isProduction ? '' : crypto.createHash('sha256').update('meridian-dev-local-only').digest('hex'));

if (isProduction && (!jwtSecret || jwtSecret.length < 32)) {
  throw new Error('FATAL: JWT_SECRET (min 32 chars) must be set in production.');
}

const storageMode =
  process.env.STORAGE_MODE || (process.env.MONGODB_URI ? 'mongo' : isProduction ? 'mongo' : 'memory');

if (isProduction && storageMode === 'mongo' && !process.env.MONGODB_URI) {
  throw new Error('FATAL: MONGODB_URI must be set in production when STORAGE_MODE=mongo.');
}

export const env = {
  nodeEnv,
  isProduction,
  isTest: nodeEnv === 'test',
  port: Number(process.env.PORT || 5000),
  storageMode,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/meridian_hr_analytics',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  frontendOrigins: (process.env.FRONTEND_ORIGIN || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  allowDemoAuth:
    process.env.ALLOW_DEMO_AUTH !== undefined
      ? process.env.ALLOW_DEMO_AUTH === 'true'
      : !isProduction,
  seedOnBoot:
    process.env.SEED_ON_BOOT !== undefined
      ? process.env.SEED_ON_BOOT === 'true'
      : !isProduction,
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  rateLimitMaxAuth: Number(process.env.RATE_LIMIT_MAX_AUTH || 50),
  logLevel: process.env.LOG_LEVEL || (nodeEnv === 'test' ? 'error' : 'info'),
};
