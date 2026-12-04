import { tenantRepository } from '../repositories/tenantRepository.js';
import { userRepository } from '../repositories/userRepository.js';
import { auditService } from './auditService.js';
import { notFound } from '../utils/AppError.js';

export const workspaceService = {
  async getWorkspace(tenantId) {
    const [tenant, activeUserCount] = await Promise.all([
      tenantRepository.findById(tenantId),
      userRepository.countActiveByTenant(tenantId),
    ]);
    if (!tenant) throw notFound('Workspace not found.');

    const completedSteps = tenant.setupSteps.filter((s) => s.completed).length;
    const requiredComplete = tenant.setupSteps.every((s) => !s.required || s.completed);

    return {
      tenant,
      activeUserCount,
      readiness: {
        completedSteps,
        totalSteps: tenant.setupSteps.length,
        isReady: requiredComplete,
      },
    };
  },

  async toggleSetupStep({ tenantId, user, stepId, completed }) {
    const tenant = await tenantRepository.findById(tenantId);
    if (!tenant) throw notFound('Workspace not found.');

    const exists = tenant.setupSteps.some((s) => s.id === stepId);
    if (!exists) throw notFound(`Setup step "${stepId}" not found.`);

    const updatedSteps = tenant.setupSteps.map((s) =>
      s.id === stepId ? { ...s, completed: completed !== undefined ? Boolean(completed) : !s.completed } : s
    );

    const updated = await tenantRepository.updateById(tenantId, { setupSteps: updatedSteps });

    await auditService.log({
      tenantId,
      actorUser: user,
      action: 'workspace_setup_step_updated',
      target: stepId,
      outcome: 'Completed',
      details: `Onboarding step "${stepId}" updated.`,
    });

    return { tenant: updated };
  },

  async updateSettings({ tenantId, user, policyUpdates }) {
    const tenant = await tenantRepository.findById(tenantId);
    if (!tenant) throw notFound('Workspace not found.');

    const nextPolicies = { ...tenant.policies, ...policyUpdates };
    const updated = await tenantRepository.updateById(tenantId, { policies: nextPolicies });

    await auditService.log({
      tenantId,
      actorUser: user,
      action: 'workspace_policy_updated',
      target: 'Tenant Security & Analytics Policy',
      outcome: 'Completed',
      details: `Updated policies: ${Object.keys(policyUpdates).join(', ')}.`,
    });

    return { tenant: updated };
  },

  async updateSubscription({ tenantId, user, subscriptionStatus }) {
    const tenant = await tenantRepository.findById(tenantId);
    if (!tenant) throw notFound('Workspace not found.');

    const prevStatus = tenant.subscriptionStatus;
    const updated = await tenantRepository.updateById(tenantId, { subscriptionStatus });

    await auditService.log({
      tenantId,
      actorUser: user,
      action: 'subscription_status_changed',
      target: tenant.planName,
      outcome: 'Completed',
      details: `Entitlement status changed from ${prevStatus} to ${subscriptionStatus}.`,
    });

    return { tenant: updated };
  },
};
