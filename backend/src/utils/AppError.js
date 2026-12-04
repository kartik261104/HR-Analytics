export class AppError extends Error {
  constructor(statusCode, code, message, errors = []) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
    this.isOperational = true;
  }
}

export function badRequest(message, code = 'BAD_REQUEST', errors = []) {
  return new AppError(400, code, message, errors);
}

export function unauthorized(message = 'Authentication required.', code = 'UNAUTHORIZED') {
  return new AppError(401, code, message);
}

export function forbidden(message = 'Access denied.', code = 'FORBIDDEN') {
  return new AppError(403, code, message);
}

export function notFound(message = 'Resource not found.', code = 'NOT_FOUND') {
  return new AppError(404, code, message);
}

export function conflict(message, code = 'CONFLICT') {
  return new AppError(409, code, message);
}

export function unprocessable(message, code = 'UNPROCESSABLE_ENTITY', errors = []) {
  return new AppError(422, code, message, errors);
}
