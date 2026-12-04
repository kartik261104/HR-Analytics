import { authService } from '../services/authService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import {
  validateDemoLoginBody,
  validateLoginBody,
  validateRecoveryBody,
} from '../validators/authValidator.js';

export const authController = {
  login: asyncHandler(async (req, res) => {
    const payload = validateLoginBody(req.body);
    const result = await authService.login(payload);
    return sendSuccess(res, result);
  }),

  demoPersonas: asyncHandler(async (_req, res) => {
    const result = await authService.listDemoPersonas();
    return sendSuccess(res, result);
  }),

  demoLogin: asyncHandler(async (req, res) => {
    const payload = validateDemoLoginBody(req.body);
    const result = await authService.demoLogin(payload);
    return sendSuccess(res, result);
  }),

  logout: asyncHandler(async (req, res) => {
    const result = await authService.logout({
      jti: req.auth.jti,
      user: req.auth.user,
      tenantId: req.auth.tenantId,
    });
    return sendSuccess(res, result);
  }),

  recovery: asyncHandler(async (req, res) => {
    const payload = validateRecoveryBody(req.body);
    const result = await authService.requestRecovery(payload);
    return sendSuccess(res, result);
  }),

  me: asyncHandler(async (req, res) => {
    return sendSuccess(res, {
      user: req.auth.user,
      tenant: req.auth.tenant,
    });
  }),
};
