import { Ticket } from '../models/Ticket.js';
import { createTicket, updateTicket, listQuery, objectId } from '../utils/validation.js';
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
const populateOwner = (ticket) => ticket.populate('createdBy', 'name email');

export async function list(req, res) {
  const { q, status, priority, category, page, limit } = listQuery.parse(req.query);
  const filter = { ...scope(req.user) };
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (category) filter.category = category;
  if (q) {
    const regex = new RegExp(escaped(q), 'i');
    filter.$or = [{ title: regex }, { description: regex }];
  }
  const [tickets, total] = await Promise.all([
    Ticket.find(filter)
      .select('-description')
      .populate('createdBy', 'name email')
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
  res.status(201).json({ ticket: await populateOwner(ticket) });
}
export async function detail(req, res) {
  const ticket = await findTicket(req, true);
  res.json({ ticket: await populateOwner(ticket) });
}
export async function update(req, res) {
  const values = updateTicket.parse(req.body);
  const ticket = await findTicket(req, true);
  if (req.user.role !== 'admin' && 'status' in values)
    throw new ApiError(403, 'Only administrators can change ticket status.');
  for (const [key, value] of Object.entries(values)) {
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
  res.json({ ticket: await populateOwner(ticket) });
}
export async function remove(req, res) {
  const ticket = await findTicket(req);
  const result = await Ticket.deleteOne({ _id: ticket._id, __v: ticket.__v, ...scope(req.user) });
  if (!result.deletedCount)
    throw new ApiError(409, 'Ticket changed or was deleted. Refresh and try again.');
  res.status(204).end();
}
export async function history(req, res) {
  const ticket = await findTicket(req, true);
  res.json({ activity: ticket.activity });
}
