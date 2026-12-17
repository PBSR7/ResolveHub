import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CircleDot,
  Clock3,
  CheckCircle2,
  Ticket,
  Plus,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ErrorMessage, Skeleton } from '../components/Common';
import { useApiData, useDocumentTitle } from '../hooks/useApiData';
import TicketTable from '../components/TicketTable';
import { STATUSES, PRIORITIES, greeting } from '../utils/tickets';
const colors = {
  Open: '#5775e7',
  'In progress': '#e9a13b',
  Resolved: '#249a82',
  Closed: '#9ba9b9',
};
const priorityColors = { Urgent: '#dc6263', High: '#e9a13b', Medium: '#5775e7', Low: '#249a82' };

function Metric({ label, number, Icon, tone, sub, to }) {
  return (
    <Link to={to} className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <span className={`metric-icon ${tone}`}>
          <Icon size={20} />
        </span>
      </div>
      <strong>{number}</strong>
      <div className="metric-bottom">
        {sub}
        <ArrowUpRight size={15} />
      </div>
    </Link>
  );
}
function StatusChart({ stats }) {
  let position = 0;
  const gradient = STATUSES.map((status) => {
    const start = position;
    position += stats.total ? (stats.byStatus[status] / stats.total) * 100 : 0;
    return `${colors[status]} ${start}% ${position}%`;
  }).join(', ');
  return (
    <section className="panel chart-panel">
      <div className="panel-heading">
        <div>
          <h3>Tickets by status</h3>
          <p>Current distribution across all visible tickets</p>
        </div>
      </div>
      <div className="donut-box">
        <div
          className="donut"
          style={{ background: stats.total ? `conic-gradient(${gradient})` : '#e8edf3' }}
          role="img"
          aria-label={STATUSES.map((s) => `${s}: ${stats.byStatus[s]}`).join(', ')}
        >
          <div className="donut-inner">
            <strong>{stats.total}</strong>
            <span>Total tickets</span>
          </div>
        </div>
        <div className="legend">
          {STATUSES.map((s) => (
            <div key={s}>
              <span style={{ background: colors[s] }} />
              <span>{s}</span>
              <strong>{stats.byStatus[s]}</strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
function PriorityChart({ stats }) {
  const max = Math.max(1, ...Object.values(stats.byPriority));
  return (
    <section className="panel chart-panel">
      <div className="panel-heading">
        <div>
          <h3>Priority breakdown</h3>
          <p>Focus on the requests that need attention</p>
        </div>
      </div>
      <div className="bars">
        {[...PRIORITIES].reverse().map((p) => (
          <div key={p} className="bar-row">
            <span>{p}</span>
            <div className="bar-track">
              <div
                className="bar-fill"
                style={{
                  width: `${(stats.byPriority[p] / max) * 100}%`,
                  background: priorityColors[p],
                }}
              />
            </div>
            <strong>{stats.byPriority[p]}</strong>
          </div>
        ))}
      </div>
      <div className="resolution-summary">
        <div>
          <span>Resolution rate</span>
          <strong>{stats.resolutionRate}%</strong>
        </div>
        <div>
          <span>Avg. resolution time</span>
          <strong>
            {stats.averageResolutionHours === null
              ? '—'
              : `${stats.averageResolutionHours.toFixed(1)}h`}
          </strong>
        </div>
      </div>
    </section>
  );
}
export default function Dashboard() {
  const { user } = useAuth();
  const admin = user.role === 'admin';
  useDocumentTitle('Dashboard');
  const { data: stats, error, loading, reload } = useApiData('/dashboard/stats');
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">OVERVIEW</div>
          <h1>Support dashboard</h1>
          <p>
            {greeting()}, {user.name.split(' ')[0]}. Here's what's happening with{' '}
            {admin ? 'your workspace' : 'your requests'}.
          </p>
        </div>
        <div className="heading-actions">
          <button className="button secondary" onClick={reload} disabled={loading}>
            <RefreshCw size={17} className={loading && stats ? 'spin' : ''} /> Refresh
          </button>
          <Link className="button primary" to="/tickets/new">
            <Plus size={19} /> New ticket
          </Link>
        </div>
      </div>
      <ErrorMessage message={error} retry={reload} />
      {!stats && !error && (
        <>
          <div className="metrics" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="metric-card skeleton-card">
                <span className="skeleton short" />
                <span className="skeleton tall" />
                <span className="skeleton" />
              </div>
            ))}
          </div>
          <section className="panel" role="status" aria-label="Loading dashboard">
            <Skeleton rows={5} />
          </section>
        </>
      )}
      {stats && (
        <div className={loading ? 'refreshing' : ''} aria-busy={loading}>
          <div className="metrics">
            <Metric
              label="Total tickets"
              number={stats.total}
              Icon={Ticket}
              tone="blue"
              sub="All tickets"
              to="/tickets"
            />
            <Metric
              label="Open tickets"
              number={stats.byStatus.Open}
              Icon={CircleDot}
              tone="indigo"
              sub="Awaiting action"
              to="/tickets?status=Open"
            />
            <Metric
              label="In progress"
              number={stats.byStatus['In progress']}
              Icon={Clock3}
              tone="amber"
              sub="Being worked on"
              to="/tickets?status=In+progress"
            />
            <Metric
              label="Resolved tickets"
              number={stats.byStatus.Resolved}
              Icon={CheckCircle2}
              tone="green"
              sub="Marked resolved"
              to="/tickets?status=Resolved"
            />
          </div>
          {admin && stats.total > 0 && (
            <div className="queue-callout">
              <UserCheck size={19} />
              <span>
                <strong>{stats.activeUnassigned}</strong> active{' '}
                {stats.activeUnassigned === 1 ? 'ticket needs' : 'tickets need'} an agent ·{' '}
                <strong>{stats.activeAssignedToMe}</strong> assigned to you
              </span>
              <Link className="text-link" to="/tickets?assignee=unassigned">
                Review unassigned <ArrowUpRight size={15} />
              </Link>
              <Link className="text-link" to="/tickets?assignee=me">
                My queue <ArrowUpRight size={15} />
              </Link>
            </div>
          )}
          {stats.total > 0 && (
            <div className="charts-grid">
              <StatusChart stats={stats} />
              <PriorityChart stats={stats} />
            </div>
          )}
          <section className="panel recent-panel">
            <div className="panel-heading">
              <div>
                <h3>Recent tickets</h3>
                <p>Latest updates in {admin ? 'your workspace' : 'your requests'}</p>
              </div>
              {stats.total > 0 && (
                <Link className="text-link" to="/tickets">
                  View all <ArrowUpRight size={15} />
                </Link>
              )}
            </div>
            <TicketTable
              tickets={stats.recent}
              showOwner={admin}
              emptyDescription={
                admin
                  ? 'New requests from your team will appear here.'
                  : 'Raise your first request and track its progress here.'
              }
              emptyAction={
                <Link className="button primary small" to="/tickets/new">
                  <Plus size={16} /> Create ticket
                </Link>
              }
            />
          </section>
        </div>
      )}
    </>
  );
}
