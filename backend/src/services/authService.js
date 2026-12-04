import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { sessionRepository } from '../repositories/sessionRepository.js';
import { tenantRepository } from '../repositories/tenantRepository.js';
import { toSafeUser, userRepository } from '../repositories/userRepository.js';
import { auditService } from './auditService.js';
import { forbidden, unauthorized } from '../utils/AppError.js';
import { verifyPassword } from '../utils/password.js';
import { formatISTTimestamp } from '../utils/time.js';

function parseJwtMaxMs(expiresIn) {
  if (typeof expiresIn === 'number') return expiresIn * 1000;
  const match = String(expiresIn).match(/^(\d+)([smhd])$/);
  if (!match) return 8 * 60 * 60 * 1000;
  const val = Number(match[1]);
  const unit = match[2];
  const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return val * multipliers[unit];
}

async function issueSessionForUser(user, authMethod) {
  const tenant = await tenantRepository.findById(user.tenantId);
  if (!tenant) {
    throw unauthorized('Workspace not found for user.');
  }

  const jti = crypto.randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + parseJwtMaxMs(env.jwtExpiresIn));

  await sessionRepository.create({
    jti,
    userId: user.id,
    tenantId: tenant.id,
    authMethod,
    lastActivityAt: now,
    expiresAt,
    revokedAt: null,
  });

  const lastLoginAt = formatISTTimestamp(now);
  const updatedUser = await userRepository.updateByTenantAndId(tenant.id, user.id, { lastLoginAt });

  const token = jwt.sign(
    {
      sub: user.id,
      tid: tenant.id,
      jti,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

  await auditService.log({
    tenantId: tenant.id,
    actorUser: updatedUser || user,
    action: 'auth_login_success',
    target: 'Workspace Session',
    outcome: 'Allowed',
    details: `Authenticated via ${authMethod}.`,
  });

  return {
    token,
    expiresAt: expiresAt.toISOString(),
    user: toSafeUser(updatedUser || user),
    tenant,
  };
}

export const authService = {
  async login({ email, password }) {
    const user = await userRepository.findByEmailForAuth(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      // FR-AUTH-01: Uniform generic error; never disclose account existence
      if (user) {
        await auditService.log({
          tenantId: user.tenantId,
          actorUser: user,
          action: 'auth_login_failed',
          target: 'Workspace Session',
          outcome: 'Denied',
          details: 'Invalid password attempt.',
        });
      }
      throw unauthorized(
        'Invalid email or password. Please verify your workspace credentials and try again.',
        'INVALID_CREDENTIALS'
      );
    }

    return issueSessionForUser(user, 'password');
  },

  async demoLogin({ userId }) {
    if (!env.allowDemoAuth) {
      throw forbidden('Demo persona switching is disabled in this environment.', 'DEMO_AUTH_DISABLED');
    }
    const user = await userRepository.findById(userId);
    if (!user || user.status !== 'Active') {
      throw unauthorized('Demo persona account is unavailable.', 'INVALID_CREDENTIALS');
    }
    return issueSessionForUser(user, 'sso-demo');
  },

  async listDemoPersonas() {
    if (!env.allowDemoAuth) {
      throw forbidden('Demo persona listing is disabled in this environment.', 'DEMO_AUTH_DISABLED');
    }
    const [users, tenants] = await Promise.all([
      userRepository.listDemoActiveUsers(),
      tenantRepository.listPublicSummaries(),
    ]);
    return { users, tenants };
  },

  async logout({ jti, user, tenantId }) {
    await sessionRepository.revokeByJti(jti, 'user_logout');
    await auditService.log({
      tenantId,
      actorUser: user,
      action: 'auth_signout',
      target: 'Workspace Session',
      outcome: 'Completed',
      details: 'User signed out securely.',
    });
    return { loggedOut: true };
  },

  async requestRecovery({ email }) {
    // FR-AUTH-04: Never disclose whether email exists
    const user = await userRepository.findByEmailForAuth(email);
    if (user) {
      await auditService.log({
        tenantId: user.tenantId,
        actorUser: user,
        action: 'auth_recovery_requested',
        target: 'Account Recovery',
        outcome: 'Completed',
        details: 'Password recovery instructions requested.',
      });
    }
    return {
      accepted: true,
      message:
        'If an active workspace account matches your email, recovery instructions have been sent.',
    };
  },
};
