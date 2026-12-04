import { Router } from 'express';
import { adminRouter } from './adminRoutes.js';
import { analyticsRouter } from './analyticsRoutes.js';
import { authRouter } from './authRoutes.js';
import { glossaryRouter } from './glossaryRoutes.js';
import { healthRouter } from './healthRoutes.js';
import { importRouter } from './importRoutes.js';
import { reportRouter } from './reportRoutes.js';
import { workspaceRouter } from './workspaceRoutes.js';

export const apiV1Router = Router();

apiV1Router.use('/health', healthRouter);
apiV1Router.use('/auth', authRouter);
apiV1Router.use('/workspace', workspaceRouter);
apiV1Router.use('/analytics', analyticsRouter);
apiV1Router.use('/imports', importRouter);
apiV1Router.use('/reports', reportRouter);
apiV1Router.use('/admin', adminRouter);
apiV1Router.use('/', glossaryRouter);
