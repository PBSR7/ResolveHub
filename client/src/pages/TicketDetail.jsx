import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Pencil,
  PlayCircle,
  RotateCcw,
  Trash2,
  UserCheck,
  UserRound,
  XCircle,
} from 'lucide-react';
import {
  ErrorMessage,
  Modal,
  PriorityBadge,
  RelativeTime,
  Skeleton,
  StatusBadge,
  SuccessMessage,
} from '../components/Common';
import TicketForm from '../components/TicketForm';
import Comments from '../components/Comments';
import { useAuth } from '../context/AuthContext';
import { useApiData, useDocumentTitle } from '../hooks/useApiData';
import { formatDate, formatTime, initials, ticketId } from '../utils/tickets';

// Next sensible workflow steps for each status (admin quick actions).
const NEXT_STEPS = {
  Open: [
    ['In progress', 'Start work', PlayCircle],
    ['Resolved', 'Resolve', CheckCircle2],
  ],
  'In progress': [
    ['Resolved', 'Resolve', CheckCircle2],
    ['Open', 'Move back to open', RotateCcw],
  ],
  Resolved: [
    ['Closed', 'Close ticket', XCircle],
    ['Open', 'Reopen', RotateCcw],
  ],
  Closed: [['Open', 'Reopen', RotateCcw]],
};

export default function TicketDetail() {
  const { id } = useParams();
  const { api, user } = useAuth();
  const admin = user.role === 'admin';
  const navigate = useNavigate();
  const location = useLocation();
  const { data, setData, error: loadError, reload } = useApiData(`/tickets/${id}`);
  const ticket = data?.ticket?._id === id ? data.ticket : null;
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(location.state?.message || '');
  const clearMessage = useCallback(() => setMessage(''), []);
  const closeConfirm = useCallback(() => setConfirm(false), []);
  const { data: agentData } = useApiData(admin ? '/users/agents' : null);
  const agents = agentData?.agents || [];
  const adjustCommentCount = useCallback(
    (delta) =>
      setData((d) => ({
        ...d,
        ticket: { ...d.ticket, commentCount: Math.max(0, (d.ticket.commentCount || 0) + delta) },
      })),
    [setData],
  );
  useDocumentTitle(ticket ? `${ticketId(ticket._id)} ${ticket.title}` : 'Ticket');
  useEffect(() => {
    if (location.state?.message) navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);
  useEffect(() => {
    setEditing(false);
    setConfirm(false);
    setError('');
  }, [id]);

  async function save(values) {
    const result = await api(`/tickets/${id}`, { method: 'PATCH', body: values });
    setData(result);
    setEditing(false);
    setMessage('Ticket updated successfully.');
  }
  async function assign(assignedTo) {
    setBusy(true);
    setError('');
    try {
      await save({ assignedTo: assignedTo || null });
      const agent = agents.find((a) => a.id === assignedTo);
      setMessage(
        agent ? `Assigned to ${agent.id === user.id ? 'you' : agent.name}.` : 'Assignee removed.',
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function changeStatus(status) {
    setBusy(true);
    setError('');
    try {
      await save({ status });
      setMessage(`Ticket moved to ${status}.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    setError('');
    try {
      await api(`/tickets/${id}`, { method: 'DELETE' });
      navigate('/tickets', { replace: true });
    } catch (e) {
      setError(e.message);
      setConfirm(false);
      setBusy(false);
    }
  }
  return (
    <>
      <Link className="back-link" to="/tickets">
        <ArrowLeft size={17} /> Back to tickets
      </Link>
      <ErrorMessage message={loadError || error} retry={loadError ? reload : undefined} />
      {!ticket && !loadError && (
        <section className="panel">
          <Skeleton rows={4} />
        </section>
      )}
      {ticket && (
        <>
          <div className="page-heading">
            <div>
              <div className="eyebrow">{ticketId(ticket._id)}</div>
              <h1>{ticket.title}</h1>
              <div className="detail-badges">
                <StatusBadge value={ticket.status} />
                <PriorityBadge value={ticket.priority} />
                <span className="category-tag">{ticket.category}</span>
              </div>
            </div>
            <div className="heading-actions">
              <button
                className="button secondary"
                onClick={() => {
                  setEditing((v) => !v);
                  setMessage('');
                }}
              >
                <Pencil size={17} /> {editing ? 'Cancel edit' : 'Edit ticket'}
              </button>
              <button
                className="button danger-outline"
                onClick={() => {
                  setConfirm(true);
                  setEditing(false);
                }}
              >
                <Trash2 size={17} /> Delete
              </button>
            </div>
          </div>
          <SuccessMessage message={message} onDismiss={clearMessage} />
          {admin && !editing && (
            <div className="quick-actions" role="group" aria-label="Workflow actions">
              <span>Next step</span>
              {NEXT_STEPS[ticket.status].map(([status, label, Icon]) => (
                <button
                  key={status}
                  className={`button small ${status === 'Resolved' ? 'primary' : 'secondary'}`}
                  onClick={() => changeStatus(status)}
                  disabled={busy}
                >
                  <Icon size={16} /> {label}
                </button>
              ))}
            </div>
          )}
          {confirm && (
            <Modal title="Delete this ticket?" onClose={closeConfirm} busy={busy}>
              <p>
                <strong>{ticket.title}</strong> and its activity history will be permanently
                deleted. This cannot be undone.
              </p>
              <div className="modal-actions">
                <button className="button secondary" onClick={closeConfirm} disabled={busy}>
                  Cancel
                </button>
                <button className="button danger" onClick={remove} disabled={busy}>
                  {busy ? 'Deleting…' : 'Delete ticket'}
                </button>
              </div>
            </Modal>
          )}
          <div className="detail-grid">
            <div className="detail-main">
              <section className="panel form-panel">
                <div className="panel-heading">
                  <h3>{editing ? 'Edit ticket' : 'Description'}</h3>
                </div>
                {editing ? (
                  <TicketForm
                    initial={ticket}
                    admin={admin}
                    onSave={save}
                    onCancel={() => setEditing(false)}
                  />
                ) : (
                  <div className="description">{ticket.description}</div>
                )}
              </section>
              <Comments
                ticketId={ticket._id}
                status={ticket.status}
                onCountChange={adjustCommentCount}
              />
              <section className="panel activity-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Activity history</h3>
                    <p>
                      {ticket.activity?.length || 0}{' '}
                      {ticket.activity?.length === 1 ? 'event' : 'events'} on this ticket
                    </p>
                  </div>
                  <Clock3 size={20} className="muted" />
                </div>
                <ol className="timeline">
                  {[...(ticket.activity || [])].reverse().map((a, i) => (
                    <li key={`${a.at}-${i}`} className="timeline-item">
                      <div className="timeline-marker" />
                      <div>
                        <strong>{a.action}</strong>
                        <div>
                          {a.actorName} · <RelativeTime value={a.at} />
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
            <aside className="panel metadata-panel">
              <div className="panel-heading">
                <h3>Ticket details</h3>
              </div>
              <div className="metadata-body">
                <div>
                  <span>
                    <UserRound size={16} /> Requester
                  </span>
                  <div className="requester">
                    <span className="avatar">{initials(ticket.createdBy?.name)}</span>
                    <div>
                      <strong>{ticket.createdBy?.name || 'Unknown'}</strong>
                      <small>{ticket.createdBy?.email}</small>
                    </div>
                  </div>
                </div>
                <div>
                  <span>
                    <UserCheck size={16} /> Assigned agent
                  </span>
                  {admin ? (
                    <div className="assignee-control">
                      <label htmlFor="assignee" className="sr-only">
                        Assigned agent
                      </label>
                      <select
                        id="assignee"
                        value={ticket.assignedTo?._id || ''}
                        onChange={(e) => assign(e.target.value)}
                        disabled={busy || !agentData}
                      >
                        <option value="">Unassigned</option>
                        {agents.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                            {a.id === user.id ? ' (you)' : ''}
                          </option>
                        ))}
                      </select>
                      {ticket.assignedTo?._id !== user.id && (
                        <button
                          className="text-button"
                          onClick={() => assign(user.id)}
                          disabled={busy}
                        >
                          Assign to me
                        </button>
                      )}
                    </div>
                  ) : ticket.assignedTo ? (
                    <div className="requester">
                      <span className="avatar avatar-support">
                        {initials(ticket.assignedTo.name)}
                      </span>
                      <div>
                        <strong>{ticket.assignedTo.name}</strong>
                        <small>Support agent</small>
                      </div>
                    </div>
                  ) : (
                    <strong className="muted-value">Not assigned yet</strong>
                  )}
                </div>
                <div>
                  <span>
                    <CalendarDays size={16} /> Created
                  </span>
                  <strong>{formatDate(ticket.createdAt)}</strong>
                </div>
                <div>
                  <span>
                    <Clock3 size={16} /> Last updated
                  </span>
                  <strong>{formatTime(ticket.updatedAt)}</strong>
                </div>
                {ticket.resolvedAt && (
                  <div>
                    <span>
                      <CheckCircle2 size={16} /> Completed
                    </span>
                    <strong>{formatTime(ticket.resolvedAt)}</strong>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </>
      )}
    </>
  );
}
