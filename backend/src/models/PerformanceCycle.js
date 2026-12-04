import mongoose from 'mongoose';

const ratingBandSchema = new mongoose.Schema(
  {
    ratingLabel: { type: String, required: true },
    scoreBand: { type: String, required: true },
    count: { type: Number, default: 0 },
  },
  { _id: false }
);

const deptCoverageSchema = new mongoose.Schema(
  {
    department: { type: String, required: true },
    eligible: { type: Number, default: 0 },
    completed: { type: Number, default: 0 },
    missing: { type: Number, default: 0 },
    avgRating: { type: Number, default: null },
  },
  { _id: false }
);

const performanceCycleSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    tenantId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    period: { type: String, required: true },
    status: { type: String, enum: ['Completed', 'In Progress'], default: 'In Progress' },
    eligibleEmployees: { type: Number, default: 0 },
    completedReviews: { type: Number, default: 0 },
    missingReviews: { type: Number, default: 0 },
    scaleDefinition: { type: String, required: true },
    ratings: { type: [ratingBandSchema], default: [] },
    departmentCoverage: { type: [deptCoverageSchema], default: [] },
  },
  { timestamps: true }
);

performanceCycleSchema.index({ tenantId: 1, id: 1 }, { unique: true });

export const PerformanceCycle =
  mongoose.models.PerformanceCycle || mongoose.model('PerformanceCycle', performanceCycleSchema);
