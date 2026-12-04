import mongoose from 'mongoose';
import { SALARY_DETAIL_LEVELS, USER_ROLES, USER_STATUSES } from '../constants/roles.js';

const userSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, required: true },
    status: { type: String, enum: USER_STATUSES, default: 'Invited' },
    departmentScope: { type: String, default: null },
    hasSalaryPermission: { type: Boolean, default: false },
    salaryDetailLevel: { type: String, enum: SALARY_DETAIL_LEVELS, default: 'none' },
    canViewEmployeeDetails: { type: Boolean, default: false },
    canImportData: { type: Boolean, default: false },
    canExportReports: { type: Boolean, default: false },
    canManageWorkspace: { type: Boolean, default: false },
    lastLoginAt: { type: String, default: 'Pending invitation' },
  },
  { timestamps: true }
);

userSchema.index(
  { tenantId: 1, email: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['Active', 'Invited'] } },
  }
);
userSchema.index({ tenantId: 1, status: 1 });

export const User = mongoose.models.User || mongoose.model('User', userSchema);
