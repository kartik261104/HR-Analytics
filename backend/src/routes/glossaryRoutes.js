import { Router } from 'express';
import { glossaryController } from '../controllers/glossaryController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { enforceTenantIsolation } from '../middlewares/authorize.js';

export const glossaryRouter = Router();

glossaryRouter.use(authenticate, enforceTenantIsolation);

glossaryRouter.get('/glossary', glossaryController.listGlossary);
glossaryRouter.post('/support/tickets', glossaryController.submitSupportTicket);
