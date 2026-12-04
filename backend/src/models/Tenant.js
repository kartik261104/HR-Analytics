import mongoose from 'mongoose';

const setupStepSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    completed: { type: Boolean, default: false },
    required: { type: Boolean, default: true },
    targetScreen: { type: String },
  },
  { _id: false }
);

const tenantSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    industry: { type: String, required: true },
    city: { type: String, default: 'Mumbai, Maharashtra' },
    timezone: { type: String, default: 'Asia/Kolkata (IST)' },
    currency: { type: String, enum: ['INR'], default: 'INR' },
    planName: { type: String, default: 'Pilot Standard' },
    seatLimit: { type: Number, default: 25, min: 1 },
    subscriptionStatus: {
      type: String,
      enum: ['Active', 'Grace Period', 'Expired'],
      default: 'Active',
    },
    lastRefreshedAt: { type: String, default: '' },
    sourceLabel: { type: String, default: '' },
    departments: { type: [String], default: [] },
    setupSteps: { type: [setupStepSchema], default: [] },
    policies: {
      sessionTimeoutMins: { type: Number, enum: [15, 30, 60], default: 30 },
      partialImportPolicy: {
        type: String,
        enum: ['accept-valid', 'quarantine'],
        default: 'accept-valid',
      },
      suppressionMinGroup: { type: Number, enum: [5, 10], default: 5 },
    },
  },
  { timestamps: true }
);

export const Tenant = mongoose.models.Tenant || mongoose.model('Tenant', tenantSchema);
