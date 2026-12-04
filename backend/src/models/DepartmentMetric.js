import mongoose from 'mongoose';

const departmentMetricSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true },
    department: { type: String, required: true },
    activeHeadcount: { type: Number, default: 0 },
    priorHeadcount: { type: Number, default: 0 },
    fullTime: { type: Number, default: 0 },
    contract: { type: Number, default: 0 },
    probation: { type: Number, default: 0 },
    onNotice: { type: Number, default: 0 },
    avgTenureMonths: { type: Number, default: 0 },
    annualPayrollLakhs: { type: Number, default: 0 },
    priorPayrollLakhs: { type: Number, default: 0 },
    medianCtcLakhs: { type: Number, default: 0 },
    attritionRate: { type: Number, default: 0 },
    voluntaryExits: { type: Number, default: 0 },
    involuntaryExits: { type: Number, default: 0 },
    unknownExits: { type: Number, default: 0 },
    presentPct: { type: Number, default: null },
    approvedLeavePct: { type: Number, default: null },
    recordedAbsencePct: { type: Number, default: null },
    missingUnloggedPct: { type: Number, default: null },
    priorPresentPct: { type: Number, default: null },
  },
  { timestamps: true }
);

departmentMetricSchema.index({ tenantId: 1, department: 1 }, { unique: true });

export const DepartmentMetric =
  mongoose.models.DepartmentMetric || mongoose.model('DepartmentMetric', departmentMetricSchema);
