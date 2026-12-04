import { SUBSCRIPTION_STATUSES } from '../constants/roles.js';
import { badRequest } from '../utils/AppError.js';

export function validateWorkspaceSettingsBody(body) {
  const updates = {};

  if (body?.sessionTimeoutMins !== undefined) {
    const mins = Number(body.sessionTimeoutMins);
    if (![15, 30, 60].includes(mins)) {
      throw badRequest('sessionTimeoutMins must be 15, 30, or 60.', 'VALIDATION_ERROR');
    }
    updates.sessionTimeoutMins = mins;
  }

  if (body?.partialImportPolicy !== undefined) {
    if (!['accept-valid', 'quarantine'].includes(body.partialImportPolicy)) {
      throw badRequest('partialImportPolicy must be accept-valid or quarantine.', 'VALIDATION_ERROR');
    }
    updates.partialImportPolicy = body.partialImportPolicy;
  }

  if (body?.suppressionMinGroup !== undefined) {
    const minGroup = Number(body.suppressionMinGroup);
    if (![5, 10].includes(minGroup)) {
      throw badRequest('suppressionMinGroup must be 5 or 10.', 'VALIDATION_ERROR');
    }
    updates.suppressionMinGroup = minGroup;
  }

  if (Object.keys(updates).length === 0) {
    throw badRequest('No valid workspace settings provided.', 'VALIDATION_ERROR');
  }

  return updates;
}

export function validateSubscriptionBody(body) {
  const subscriptionStatus = body?.subscriptionStatus;
  if (!SUBSCRIPTION_STATUSES.includes(subscriptionStatus)) {
    throw badRequest('Invalid subscriptionStatus.', 'VALIDATION_ERROR');
  }
  return { subscriptionStatus };
}

export function validateSupportTicketBody(body) {
  const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
  const module = typeof body?.module === 'string' ? body.module.trim() : '';
  const description = typeof body?.description === 'string' ? body.description.trim() : '';

  const errors = [];
  if (subject.length < 3 || subject.length > 160) {
    errors.push({ field: 'subject', message: 'Subject must be 3–160 characters.' });
  }
  if (!module || module.length > 80) {
    errors.push({ field: 'module', message: 'Affected module is required.' });
  }
  if (description.length < 5 || description.length > 2000) {
    errors.push({ field: 'description', message: 'Description must be 5–2000 characters.' });
  }
  if (errors.length > 0) {
    throw badRequest('Validation failed', 'VALIDATION_ERROR', errors);
  }
  return { subject, module, description };
}
