import mongoose from 'mongoose';

const auditEventSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    tenantId: { type: String, required: true, index: true },
    timestamp: { type: String, required: true },
    actorUserId: { type: String, default: null },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true },
    target: { type: String, required: true },
    outcome: { type: String, enum: ['Allowed', 'Denied', 'Completed', 'Failed'], required: true },
    details: { type: String, required: true },
  },
  { timestamps: true }
);

auditEventSchema.index({ tenantId: 1, createdAt: -1 });
auditEventSchema.index({ tenantId: 1, outcome: 1 });

export const AuditEvent = mongoose.models.AuditEvent || mongoose.model('AuditEvent', auditEventSchema);
