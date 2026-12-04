import multer from 'multer';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/response.js';

export function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: 404,
    code: 'NOT_FOUND',
    message: `Route ${req.method} ${req.originalUrl} not found.`,
  });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return sendError(res, {
        statusCode: 400,
        code: 'FILE_TOO_LARGE',
        message: 'File exceeds the 15 MB upload limit (FR-DATA-01). Split into smaller batches.',
      });
    }
    return sendError(res, {
      statusCode: 400,
      code: 'UPLOAD_ERROR',
      message: err.message,
    });
  }

  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      errors: err.errors || [],
    });
  }

  if (err?.name === 'SyntaxError' && 'body' in err) {
    return sendError(res, {
      statusCode: 400,
      code: 'INVALID_JSON',
      message: 'Malformed JSON request body.',
    });
  }

  logger.error('Unhandled server error', {
    requestId: req.requestId,
    method: req.method,
    path: req.originalUrl,
    errorName: err?.name,
    errorMessage: err?.message,
  });

  return sendError(res, {
    statusCode: 500,
    code: 'INTERNAL_ERROR',
    message: env.isProduction ? 'An unexpected error occurred.' : err?.message || 'Internal server error',
  });
}
