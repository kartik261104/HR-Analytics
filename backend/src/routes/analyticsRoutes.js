import { Router } from 'express';
import { analyticsController } from '../controllers/analyticsController.js';
import { authenticate } from '../middlewares/authenticate.js';
import {
  enforceTenantIsolation,
  requirePermission,
  requireSalaryAccess,
} from '../middlewares/authorize.js';

export const analyticsRouter = Router();

analyticsRouter.use(authenticate, enforceTenantIsolation);

analyticsRouter.get('/dashboard', analyticsController.dashboard);
analyticsRouter.get('/employees', analyticsController.employees);
analyticsRouter.get(
  '/employees/:id',
  requirePermission('canViewEmployeeDetails', 'Employee Directory Detail'),
  analyticsController.employeeById
);
analyticsRouter.get('/attendance', analyticsController.attendance);
analyticsRouter.get('/performance', analyticsController.performance);
analyticsRouter.get('/attrition', analyticsController.attrition);
analyticsRouter.get('/salary', requireSalaryAccess, analyticsController.salary);
