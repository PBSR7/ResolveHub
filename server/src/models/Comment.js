import mongoose from 'mongoose';

// Comments live in their own collection so long conversations never bloat the ticket document
// and adding a comment never conflicts with a concurrent ticket edit (optimistic concurrency).
const commentSchema = new mongoose.Schema(
  {
    ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true },
    authorRole: { type: String, enum: ['user', 'admin'], required: true },
    body: { type: String, required: true, trim: true, minlength: 1, maxlength: 2000 },
  },
  { timestamps: true },
);
commentSchema.index({ ticket: 1, createdAt: 1 });
export const Comment = mongoose.model('Comment', commentSchema);
export const MAX_COMMENTS_PER_TICKET = 500;
