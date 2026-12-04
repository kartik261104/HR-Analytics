import { badRequest } from '../utils/AppError.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLoginBody(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  const errors = [];
  if (!email || !EMAIL_REGEX.test(email) || email.length > 254) {
    errors.push({ field: 'email', message: 'A valid work email is required.' });
  }
  if (!password || password.length < 6 || password.length > 128) {
    errors.push({ field: 'password', message: 'Password must be between 6 and 128 characters.' });
  }

  if (errors.length > 0) {
    throw badRequest('Validation failed', 'VALIDATION_ERROR', errors);
  }
  return { email, password };
}

export function validateRecoveryBody(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email || !EMAIL_REGEX.test(email) || email.length > 254) {
    throw badRequest('A valid work email is required.', 'VALIDATION_ERROR', [
      { field: 'email', message: 'Invalid email format.' },
    ]);
  }
  return { email };
}

export function validateDemoLoginBody(body) {
  const userId = typeof body?.userId === 'string' ? body.userId.trim() : '';
  if (!userId) {
    throw badRequest('userId is required.', 'VALIDATION_ERROR', [
      { field: 'userId', message: 'userId is required.' },
    ]);
  }
  return { userId };
}
