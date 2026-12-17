import { Ticket } from '../models/Ticket.js';
import { User } from '../models/User.js';
import { Comment, MAX_COMMENTS_PER_TICKET } from '../models/Comment.js';
import {
  createTicket,
  updateTicket,
  listQuery,
  objectId,
  commentId,
  newComment,
} from '../utils/validation.js';
import { ApiError } from '../utils/errors.js';

export function scope(user) {
  return user.role === 'admin' ? {} : { createdBy: user._id };
}
const escaped = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const activity = (user, action) => ({
  actor: user._id,
  actorName: user.name,
  action,
  at: new Date(),
});

async function findTicket(req, includeActivity = false) {
  const id = objectId.parse(req.params.id);
  const query = Ticket.findOne({ _id: id, ...scope(req.user) });
  if (includeActivity) query.select('+activity');
  const ticket = await query;
  if (!ticket) throw new ApiError(404, 'Ticket not found.');
  return ticket;
}
const populateTicket = (ticket) =>
  ticket.populate([
    { path: 'createdBy', select: 'name email' },
    { path: 'assignedTo', select: 'name email' },
  ]);

export async function list(req, res) {
  const { q, status, priority, category, assignee, page, limit } = listQuery.parse(req.query);
  const filter = { ...scope(req.user) };
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (category) filter.category = category;
  if (assignee)
    filter.assignedTo =
      assignee === 'me' ? req.user._id : assignee === 'unassigned' ? null : assignee;
  if (q) {
    const regex = new RegExp(escaped(q), 'i');
    filter.$or = [{ title: regex }, { description: regex }];
  }
  const [tickets, total] = await Promise.all([
    Ticket.find(filter)
      .select('-description')
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name')
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Ticket.countDocuments(filter),
  ]);
  res.json({ tickets, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
}

export async function create(req, res) {
  const values = createTicket.parse(req.body);
  const ticket = await Ticket.create({
    ...values,
    createdBy: req.user._id,
    activity: [activity(req.user, 'Created ticket')],
  });
  res.status(201).json({ ticket: await populateTicket(ticket) });
}
export async function detail(req, res) {
  const ticket = await findTicket(req, true);
  res.json({ ticket: await populateTicket(ticket) });
}

// Assignment target must be an existing support agent (admin account).
async function resolveAgent(id) {
  if (id === null) return null;
  const agent = await User.findOne({ _id: id, role: 'admin' }).select('name').lean();
  if (!agent) throw new ApiError(400, 'Tickets can only be assigned to a support agent.');
  return agent;
}

export async function update(req, res) {
  const values = updateTicket.parse(req.body);
  const admin = req.user.role === 'admin';
  if (!admin && 'status' in values)
    throw new ApiError(403, 'Only administrators can change ticket status.');
  if (!admin && 'assignedTo' in values)
    throw new ApiError(403, 'Only administrators can assign tickets.');
  const ticket = await findTicket(req, true);
  const { assignedTo, ...fields } = values;
  if ('assignedTo' in values) {
    const current = ticket.assignedTo ? String(ticket.assignedTo) : null;
    if (current !== assignedTo) {
      const agent = await resolveAgent(assignedTo);
      ticket.assignedTo = agent ? agent._id : null;
      ticket.activity.push(
        activity(req.user, agent ? `Assigned to ${agent.name}` : 'Removed assignee'),
      );
    }
  }
  for (const [key, value] of Object.entries(fields)) {
    if (ticket[key] === value) continue;
    const previous = ticket[key];
    ticket[key] = value;
    if (key === 'status') {
      const done = ['Resolved', 'Closed'].includes(value);
      ticket.resolvedAt = done ? ticket.resolvedAt || new Date() : null;
      ticket.activity.push(activity(req.user, `Status: ${previous} → ${value}`));
    } else {
      ticket.activity.push(activity(req.user, `Updated ${key}`));
    }
  }
  await ticket.save();
  res.json({ ticket: await populateTicket(ticket) });
}
export async function remove(req, res) {
  const ticket = await findTicket(req);
  const result = await Ticket.deleteOne({ _id: ticket._id, __v: ticket.__v, ...scope(req.user) });
  if (!result.deletedCount)
    throw new ApiError(409, 'Ticket changed or was deleted. Refresh and try again.');
  await Comment.deleteMany({ ticket: ticket._id });
  res.status(204).end();
}
export async function history(req, res) {
  const ticket = await findTicket(req, true);
  res.json({ activity: ticket.activity });
}

// ---- Comments: anyone who can see the ticket can read and add comments ----
export async function listComments(req, res) {
  const ticket = await findTicket(req);
  const comments = await Comment.find({ ticket: ticket._id })
    .sort({ createdAt: 1, _id: 1 })
    .limit(MAX_COMMENTS_PER_TICKET)
    .lean();
  res.json({ comments });
}
export async function addComment(req, res) {
  const { body } = newComment.parse(req.body);
  const ticket = await findTicket(req);
  if (ticket.status === 'Closed')
    throw new ApiError(409, 'This ticket is closed. Reopen it to continue the conversation.');
  if (ticket.commentCount >= MAX_COMMENTS_PER_TICKET)
    throw new ApiError(409, 'This ticket has reached the comment limit.');
  const comment = await Comment.create({
    ticket: ticket._id,
    author: req.user._id,
    authorName: req.user.name,
    authorRole: req.user.role,
    body,
  });
  // Atomic counter update (also bumps updatedAt) without touching the ticket's version.
  await Ticket.updateOne({ _id: ticket._id }, { $inc: { commentCount: 1 } });
  res.status(201).json({ comment });
}
export async function removeComment(req, res) {
  const ticket = await findTicket(req);
  const id = commentId.parse(req.params.commentId);
  const comment = await Comment.findOne({ _id: id, ticket: ticket._id });
  if (!comment) throw new ApiError(404, 'Comment not found.');
  if (req.user.role !== 'admin' && String(comment.author) !== String(req.user._id))
    throw new ApiError(403, 'You can only delete your own comments.');
  const result = await Comment.deleteOne({ _id: comment._id });
  if (result.deletedCount)
    await Ticket.updateOne(
      { _id: ticket._id, commentCount: { $gt: 0 } },
      { $inc: { commentCount: -1 } },
    );
  res.status(204).end();
}

export async function agents(_req, res) {
  const list = await User.find({ role: 'admin' }).select('name email').sort({ name: 1 }).lean();
  res.json({ agents: list.map((a) => ({ id: String(a._id), name: a.name, email: a.email })) });
}
