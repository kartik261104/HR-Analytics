import mongoose from 'mongoose';

const monthlyTrendSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true },
    monthOrder: { type: Number, required: true },
    month: { type: String, required: true },
    headcount: { type: Number, default: 0 },
    hires: { type: Number, default: 0 },
    exits: { type: Number, default: 0 },
    voluntaryExits: { type: Number, default: 0 },
    involuntaryExits: { type: Number, default: 0 },
    unknownExits: { type: Number, default: 0 },
    attendanceRate: { type: Number, default: 0 },
    missingAttendancePct: { type: Number, default: 0 },
    attritionRate: { type: Number, default: 0 },
    payrollCostLakhs: { type: Number, default: 0 },
    isPartialHistory: { type: Boolean, default: false },
  },
  { timestamps: true }
);

monthlyTrendSchema.index({ tenantId: 1, monthOrder: 1 }, { unique: true });

export const MonthlyTrend =
  mongoose.models.MonthlyTrend || mongoose.model('MonthlyTrend', monthlyTrendSchema);
