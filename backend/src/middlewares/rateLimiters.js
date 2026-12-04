import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

function createRateLimitHandler(message) {
  return (_req, res) => {
    res.status(429).json({
      success: false,
      message,
      code: 'RATE_LIMITED',
      errors: [],
    });
  };
}

export const authLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.isTest ? 1000 : env.rateLimitMaxAuth,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler('Too many authentication attempts. Please wait and retry.'),
});

export const sensitiveActionLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.isTest ? 1000 : 120,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler('Too many import, export, or administrative requests. Please retry shortly.'),
});
