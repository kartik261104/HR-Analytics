import { Router } from 'express';
import { getDatabaseHealth } from '../config/database.js';
import { sendSuccess } from '../utils/response.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const db = getDatabaseHealth();
  return sendSuccess(res, {
    status: 'ok',
    db: db.status,
    storageMode: db.mode,
    timestamp: new Date().toISOString(),
  });
});
