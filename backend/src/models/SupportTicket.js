import mongoose from 'mongoose';

const supportTicketSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    ticketNumber: { type: String, required: true, unique: true },
    tenantId: { type: String, required: true, index: true },
    submittedByUserId: { type: String, required: true },
    submittedByEmail: { type: String, required: true },
    subject: { type: String, required: true, trim: true },
    module: { type: String, required: true },
    description: { type: String, required: true },
    status: { type: String, enum: ['Open', 'In Review', 'Resolved'], default: 'Open' },
  },
  { timestamps: true }
);

supportTicketSchema.index({ tenantId: 1, createdAt: -1 });

export const SupportTicket =
  mongoose.models.SupportTicket || mongoose.model('SupportTicket', supportTicketSchema);
