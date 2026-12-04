import mongoose from 'mongoose';

const exportJobSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    tenantId: { type: String, required: true, index: true },
    module: { type: String, required: true },
    moduleLabel: { type: String, required: true },
    periodId: { type: String, required: true },
    periodLabel: { type: String, required: true },
    departmentScope: { type: String, required: true },
    format: { type: String, enum: ['CSV', 'XLSX', 'PDF'], required: true },
    includeSalary: { type: Boolean, default: false },
    requestedBy: { type: String, required: true },
    requestedByUserId: { type: String, required: true },
    requestedAt: { type: String, required: true },
    status: { type: String, enum: ['Completed', 'Processing', 'Failed'], required: true },
    rowCount: { type: Number, default: 0 },
    failureReason: { type: String },
    dataFreshnessAt: { type: String, required: true },
  },
  { timestamps: true }
);

exportJobSchema.index({ tenantId: 1, createdAt: -1 });

export const ExportJob = mongoose.models.ExportJob || mongoose.model('ExportJob', exportJobSchema);
