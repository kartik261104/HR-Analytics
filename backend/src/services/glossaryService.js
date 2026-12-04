import crypto from 'node:crypto';
import { REPORTING_PERIODS } from '../constants/periods.js';
import { analyticsRepository } from '../repositories/analyticsRepository.js';
import { supportRepository } from '../repositories/supportRepository.js';
import { auditService } from './auditService.js';

export const glossaryService = {
  async listGlossary({ module = 'All', search = '' } = {}) {
    const glossary = await analyticsRepository.listGlossary({ module, search });
    return { glossary, reportingPeriods: REPORTING_PERIODS };
  },

  async submitSupportTicket({ tenantId, user, payload }) {
    const ticketNumber = `SUP-${Math.floor(10000 + crypto.randomInt(0, 89999))}`;
    const ticket = await supportRepository.createTicket({
      id: `sup_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      ticketNumber,
      tenantId,
      submittedByUserId: user.id,
      submittedByEmail: user.email,
      subject: payload.subject,
      module: payload.module,
      description: payload.description,
      status: 'Open',
    });

    await auditService.log({
      tenantId,
      actorUser: user,
      action: 'support_ticket_submitted',
      target: ticketNumber,
      outcome: 'Completed',
      details: `Support request logged for ${payload.module}.`,
    });

    return { ticket };
  },
};
