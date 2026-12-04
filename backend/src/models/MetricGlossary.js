import mongoose from 'mongoose';

const metricGlossarySchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    module: { type: String, required: true },
    definition: { type: String, required: true },
    formula: { type: String, required: true },
    numerator: { type: String, required: true },
    denominator: { type: String, required: true },
    unit: { type: String, required: true },
    exclusions: { type: String, required: true },
    caveats: { type: String, required: true },
    version: { type: String, required: true },
    signedOffBy: { type: String, required: true },
  },
  { timestamps: true }
);

export const MetricGlossary =
  mongoose.models.MetricGlossary || mongoose.model('MetricGlossary', metricGlossarySchema);
