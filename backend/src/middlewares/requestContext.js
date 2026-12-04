import crypto from 'node:crypto';
import { logger } from '../config/logger.js';

export function requestContext(req, res, next) {
  req.requestId = req.headers['x-request-id'] || crypto.randomUUID();
  res.setHeader('x-request-id', req.requestId);

  const startedAt = Date.now();
  res.on('finish', () => {
    logger.info('http_request', {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Date.now() - startedAt,
      tenantId: req.auth?.tenantId ?? null,
      userId: req.auth?.userId ?? null,
    });
  });

  next();
}
