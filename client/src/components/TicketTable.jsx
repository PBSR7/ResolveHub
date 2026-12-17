import { ChevronRight, Inbox, MessageSquare } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { EmptyState, StatusBadge, PriorityBadge, RelativeTime } from './Common';
import { ticketId } from '../utils/tickets';
export default function TicketTable({
  tickets,
  showOwner = false,
  emptyDescription = 'Create a ticket to get started.',
  emptyAction,
}) {
  const navigate = useNavigate();
  if (!tickets.length)
    return (
      <EmptyState
        icon={Inbox}
        title="No tickets found"
        description={emptyDescription}
        action={emptyAction}
      />
    );
  // The whole row opens the ticket; the title link stays the keyboard/screen-reader target.
  const open = (e, id) => {
    if (e.target.closest('a, button') || window.getSelection()?.toString()) return;
    navigate(`/tickets/${id}`);
  };
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Ticket</th>
            <th>Status</th>
            <th>Priority</th>
            {showOwner && <th>Requester</th>}
            <th>Updated</th>
            <th>
              <span className="sr-only">Details</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((t) => (
            <tr key={t._id} className="clickable-row" onClick={(e) => open(e, t._id)}>
              <td>
                <Link className="ticket-title" to={`/tickets/${t._id}`}>
                  {t.title}
                </Link>
                <small className="ticket-meta">
                  {ticketId(t._id)} · {t.category}
                  {t.commentCount > 0 && (
                    <span
                      className="comment-count"
                      title={`${t.commentCount} ${t.commentCount === 1 ? 'comment' : 'comments'}`}
                    >
                      <MessageSquare size={12} aria-hidden="true" />
                      <span className="sr-only">Comments:</span> {t.commentCount}
                    </span>
                  )}
                  {!showOwner && t.assignedTo && <> · Agent: {t.assignedTo.name}</>}
                </small>
                <div className="mobile-priority">
                  <PriorityBadge value={t.priority} />
                </div>
              </td>
              <td>
                <StatusBadge value={t.status} />
              </td>
              <td>
                <PriorityBadge value={t.priority} />
              </td>
              {showOwner && (
                <td className="owner-cell">
                  {t.createdBy?.name || 'Unknown'}
                  <small className={`assignee-meta ${t.assignedTo ? '' : 'unassigned'}`}>
                    {t.assignedTo ? `Agent: ${t.assignedTo.name}` : 'Unassigned'}
                  </small>
                </td>
              )}
              <td className="date-cell">
                <RelativeTime value={t.updatedAt} />
              </td>
              <td>
                <Link
                  className="icon-button detail-link"
                  to={`/tickets/${t._id}`}
                  aria-label={`View ${t.title}`}
                  tabIndex={-1}
                >
                  <ChevronRight size={19} />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
