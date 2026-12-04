import { glossaryService } from '../services/glossaryService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { validateSupportTicketBody } from '../validators/workspaceValidator.js';

export const glossaryController = {
  listGlossary: asyncHandler(async (req, res) => {
    const module = typeof req.query?.module === 'string' ? req.query.module : 'All';
    const search = typeof req.query?.search === 'string' ? req.query.search : '';
    const result = await glossaryService.listGlossary({ module, search });
    return sendSuccess(res, result);
  }),

  submitSupportTicket: asyncHandler(async (req, res) => {
    const payload = validateSupportTicketBody(req.body);
    const result = await glossaryService.submitSupportTicket({
      tenantId: req.auth.tenantId,
      user: req.auth.user,
      payload,
    });
    return sendSuccess(res, result, 201);
  }),
};
