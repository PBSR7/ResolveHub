import mongoose from 'mongoose';
import { STATUSES, PRIORITIES, CATEGORIES } from '../utils/constants.js';

const activitySchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorName: { type: String, required: true },
    action: { type: String, required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const ticketSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 120 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
    category: { type: String, enum: CATEGORIES, required: true },
    priority: { type: String, enum: PRIORITIES, default: 'Medium' },
    status: { type: String, enum: STATUSES, default: 'Open' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    resolvedAt: { type: Date, default: null },
    // Support agent (an admin account) responsible for the ticket.
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    commentCount: { type: Number, default: 0, min: 0 },
    activity: { type: [activitySchema], default: [], select: false },
  },
  { timestamps: true, optimisticConcurrency: true },
);
ticketSchema.index({ createdBy: 1, status: 1, updatedAt: -1 });
ticketSchema.index({ updatedAt: -1 });
ticketSchema.index({ assignedTo: 1, status: 1, updatedAt: -1 });
export const Ticket = mongoose.model('Ticket', ticketSchema);
