import mongoose from 'mongoose';

const importIssueSchema = new mongoose.Schema(
  {
    rowNumber: { type: Number, required: true },
    employeeCode: { type: String, required: true },
    field: { type: String, required: true },
    severity: { type: String, enum: ['error', 'warning', 'duplicate'], required: true },
    message: { type: String, required: true },
    rawValue: { type: String, default: '' },
    resolved: { type: Boolean, default: false },
  },
  { _id: false }
);

const importJobSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    tenantId: { type: String, required: true, index: true },
    fileName: { type: String, required: true },
    fileHash: { type: String, required: true },
    datasetType: {
      type: String,
      enum: ['Employee Master', 'Attendance Log', 'Performance Cycle', 'Compensation Sheet'],
      required: true,
    },
    uploadedBy: { type: String, required: true },
    uploadedByUserId: { type: String, required: true },
    uploadedAt: { type: String, required: true },
    status: {
      type: String,
      enum: ['Published', 'Accepted Partial', 'Rejected', 'Validating'],
      required: true,
    },
    submittedRows: { type: Number, default: 0 },
    acceptedRows: { type: Number, default: 0 },
    rejectedRows: { type: Number, default: 0 },
    duplicateRows: { type: Number, default: 0 },
    warningRows: { type: Number, default: 0 },
    issues: { type: [importIssueSchema], default: [] },
  },
  { timestamps: true }
);

importJobSchema.index({ tenantId: 1, fileHash: 1 }, { unique: true });
importJobSchema.index({ tenantId: 1, createdAt: -1 });

export const ImportJob = mongoose.models.ImportJob || mongoose.model('ImportJob', importJobSchema);
