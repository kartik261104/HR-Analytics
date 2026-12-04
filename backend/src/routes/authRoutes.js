import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { authLimiter } from '../middlewares/rateLimiters.js';

export const authRouter = Router();

authRouter.post('/login', authLimiter, authController.login);
authRouter.post('/recovery', authLimiter, authController.recovery);
authRouter.get('/demo-personas', authController.demoPersonas);
authRouter.post('/demo-login', authLimiter, authController.demoLogin);

authRouter.post('/logout', authenticate, authController.logout);
authRouter.get('/me', authenticate, authController.me);
