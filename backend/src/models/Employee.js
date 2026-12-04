import mongoose from 'mongoose';

const employeeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    tenantId: { type: String, required: true, index: true },
    employeeCode: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    roleTitle: { type: String, required: true, trim: true },
    department: { type: String, default: null },
    status: {
      type: String,
      enum: ['Active', 'Probation', 'On Notice', 'Exited'],
      default: 'Active',
    },
    employmentType: {
      type: String,
      enum: ['Full-time', 'Contract'],
      default: 'Full-time',
    },
    location: { type: String, default: 'Mumbai' },
    joinDate: { type: String, default: '' },
    tenureMonths: { type: Number, default: 0, min: 0 },
    managerName: { type: String, default: 'Unassigned' },
    annualCtcInr: { type: Number, default: 0, min: 0 },
    monthlyGrossInr: { type: Number, default: 0, min: 0 },
    currency: { type: String, enum: ['INR', 'USD'], default: 'INR' },
    payBasis: {
      type: String,
      enum: ['Annual CTC', 'Monthly Gross'],
      default: 'Annual CTC',
    },
    sourceImportJobId: { type: String, default: null },
  },
  { timestamps: true }
);

employeeSchema.index({ tenantId: 1, employeeCode: 1 }, { unique: true });
employeeSchema.index({ tenantId: 1, department: 1, status: 1 });

export const Employee = mongoose.models.Employee || mongoose.model('Employee', employeeSchema);
