import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    jti: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    tenantId: { type: String, required: true, index: true },
    authMethod: { type: String, default: 'password' },
    lastActivityAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    revokedAt: { type: Date, default: null },
    revokedReason: { type: String, default: null },
  },
  { timestamps: true }
);

sessionSchema.index({ userId: 1, revokedAt: 1 });

export const Session = mongoose.models.Session || mongoose.model('Session', sessionSchema);
