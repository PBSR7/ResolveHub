import { Ticket } from '../models/Ticket.js';
import { scope } from './ticketController.js';
import { STATUSES, PRIORITIES } from '../utils/constants.js';
export async function stats(req, res) {
  const filter = scope(req.user);
  // Run the aggregation and the recent-tickets query concurrently (one round trip of latency).
  const recentQuery = Ticket.find(filter)
    .select('title status priority category updatedAt createdBy assignedTo commentCount')
    .populate('createdBy', 'name')
    .populate('assignedTo', 'name')
    .sort({ updatedAt: -1, _id: -1 })
    .limit(5)
    .lean();
  const [[summary], recent] = await Promise.all([
    Ticket.aggregate([
      { $match: filter },
      {
        $facet: {
          statuses: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          priorities: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
          // Active work queue: unassigned tickets and tickets assigned to the current user.
          queue: [
            { $match: { status: { $in: ['Open', 'In progress'] } } },
            {
              $group: {
                _id: null,
                // $ifNull: tickets created before assignment existed have no assignedTo field.
                unassigned: {
                  $sum: { $cond: [{ $eq: [{ $ifNull: ['$assignedTo', null] }, null] }, 1, 0] },
                },
                mine: { $sum: { $cond: [{ $eq: ['$assignedTo', req.user._id] }, 1, 0] } },
              },
            },
          ],
          resolution: [
            { $match: { status: { $in: ['Resolved', 'Closed'] }, resolvedAt: { $type: 'date' } } },
            {
              $group: {
                _id: null,
                averageHours: {
                  $avg: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3600000] },
                },
              },
            },
          ],
        },
      },
    ]),
    recentQuery,
  ]);
  const counts = (keys, rows) =>
    Object.fromEntries(keys.map((key) => [key, rows.find((row) => row._id === key)?.count || 0]));
  const byStatus = counts(STATUSES, summary.statuses);
  const byPriority = counts(PRIORITIES, summary.priorities);
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  const completed = byStatus.Resolved + byStatus.Closed;
  res.json({
    total,
    byStatus,
    byPriority,
    completed,
    resolutionRate: total ? Math.round((completed / total) * 100) : 0,
    averageResolutionHours: summary.resolution[0]?.averageHours ?? null,
    recent,
    activeUnassigned: summary.queue[0]?.unassigned ?? 0,
    activeAssignedToMe: summary.queue[0]?.mine ?? 0,
  });
}
