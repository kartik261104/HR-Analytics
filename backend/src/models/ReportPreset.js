import mongoose from 'mongoose';

const reportPresetSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    tenantId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    module: { type: String, required: true },
    periodId: { type: String, required: true },
    department: { type: String, required: true },
    format: { type: String, enum: ['CSV', 'XLSX', 'PDF'], required: true },
    includeSalaryColumns: { type: Boolean, default: false },
    createdBy: { type: String, required: true },
    createdByUserId: { type: String, required: true },
    createdAtLabel: { type: String, required: true },
  },
  { timestamps: true }
);

reportPresetSchema.index({ tenantId: 1, createdAt: -1 });

export const ReportPreset =
  mongoose.models.ReportPreset || mongoose.model('ReportPreset', reportPresetSchema);
