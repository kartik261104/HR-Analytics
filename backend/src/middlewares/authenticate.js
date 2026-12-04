import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { sessionRepository } from '../repositories/sessionRepository.js';
import { tenantRepository } from '../repositories/tenantRepository.js';
import { userRepository } from '../repositories/userRepository.js';
import { auditService } from '../services/auditService.js';
import { unauthorized } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    throw unauthorized('Authentication required. Please sign in.');
  }

  const token = header.slice(7).trim();
  if (!token) {
    throw unauthorized('Authentication required. Please sign in.');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw unauthorized('Invalid or expired session token.', 'SESSION_EXPIRED');
  }

  const session = await sessionRepository.findByJti(payload.jti);
  if (!session || session.revokedAt || new Date(session.expiresAt) <= new Date()) {
    throw unauthorized('Your session is no longer active. Please sign in again.', 'SESSION_EXPIRED');
  }

  const user = await userRepository.findById(payload.sub);
  if (!user || user.status !== 'Active' || user.tenantId !== payload.tid) {
    throw unauthorized('User account is inactive or unauthorized.');
  }

  const tenant = await tenantRepository.findById(user.tenantId);
  if (!tenant) {
    throw unauthorized('Workspace tenant not found.');
  }

  const timeoutMins = tenant.policies?.sessionTimeoutMins ?? 30;
  const idleMs = Date.now() - new Date(session.lastActivityAt).getTime();
  if (idleMs > timeoutMins * 60 * 1000) {
    await sessionRepository.revokeByJti(session.jti, 'inactive_timeout');
    await auditService.log({
      tenantId: tenant.id,
      actorUser: user,
      action: 'session_expired',
      target: 'Workspace Session',
      outcome: 'Completed',
      details: `Inactive session terminated after ${timeoutMins}m timeout policy (FR-AUTH-03).`,
    });
    throw unauthorized(
      'Your inactive session expired per workspace security policy. Sign in again to resume.',
      'SESSION_EXPIRED'
    );
  }

  await sessionRepository.touchActivity(session.jti);

  req.auth = {
    jti: session.jti,
    userId: user.id,
    tenantId: tenant.id,
    user,
    tenant,
  };

  next();
});
