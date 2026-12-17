import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, LoaderCircle, Plus, Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ErrorMessage, Skeleton } from '../components/Common';
import TicketTable from '../components/TicketTable';
import { useApiData, useDebouncedValue, useDocumentTitle } from '../hooks/useApiData';
import { STATUSES, PRIORITIES, CATEGORIES } from '../utils/tickets';
const fields = [
  ['status', 'Status', STATUSES, 'All statuses'],
  ['priority', 'Priority', PRIORITIES, 'All priorities'],
  ['category', 'Category', CATEGORIES, 'All categories'],
];
// Admin-only filter: [value, label] pairs.
const assigneeOptions = [
  ['me', 'Assigned to me'],
  ['unassigned', 'Unassigned'],
];

export default function Tickets() {
  const { user } = useAuth();
  const admin = user.role === 'admin';
  const title = admin ? 'All tickets' : 'My tickets';
  useDocumentTitle(title);
  const [params, setParams] = useSearchParams();
  const applied = params.get('q') || '';
  const [search, setSearch] = useState(applied);
  const debounced = useDebouncedValue(search.trim());
  const query = params.toString();
  const page = Number(params.get('page') || 1);
  const { data, error, loading, reload } = useApiData('/tickets?' + query);
  const searchInput = useRef(null);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: 'q' in changes });
  };
  // URL is the source of truth: back/forward navigation restores the search box.
  useEffect(() => setSearch(applied), [applied]);
  // Search as you type (debounced) so results follow the input without pressing Enter.
  useEffect(() => {
    if (debounced !== applied) update({ q: debounced });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const activeFilters =
    fields.filter(([key]) => params.get(key)).length +
    (params.get('assignee') ? 1 : 0) +
    (applied ? 1 : 0);
  const clearAll = () => {
    setSearch('');
    setParams({});
  };
  const first = data ? (data.page - 1) * data.limit + 1 : 0;
  const last = data ? Math.min(data.total, data.page * data.limit) : 0;
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">TICKETS</div>
          <h1>{title}</h1>
          <p>
            {admin
              ? 'Search, filter and resolve requests from every requester.'
              : 'Search, filter and follow up on your support requests.'}
          </p>
        </div>
        <Link className="button primary" to="/tickets/new">
          <Plus size={19} /> New ticket
        </Link>
      </div>
      <section className="panel tickets-panel">
        <div className="filter-row">
          <form
            className="search-box"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              update({ q: search.trim() });
            }}
          >
            <Search size={19} />
            <input
              ref={searchInput}
              aria-label="Search tickets"
              placeholder="Search by title or description…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && search) {
                  e.preventDefault();
                  setSearch('');
                  update({ q: '' });
                }
              }}
              maxLength={100}
            />
            {search && (
              <button
                type="button"
                className="icon-button clear-search"
                aria-label="Clear search text"
                onClick={() => {
                  setSearch('');
                  update({ q: '' });
                  searchInput.current?.focus();
                }}
              >
                <X size={16} />
              </button>
            )}
            <button type="submit" className="button secondary small">
              Search
            </button>
          </form>
          {fields.map(([key, label, options, all]) => (
            <select
              key={key}
              aria-label={label}
              className={params.get(key) ? 'filter-active' : ''}
              value={params.get(key) || ''}
              onChange={(e) => update({ [key]: e.target.value })}
            >
              <option value="">{all}</option>
              {options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          ))}
          {admin && (
            <select
              aria-label="Assignee"
              className={params.get('assignee') ? 'filter-active' : ''}
              value={params.get('assignee') || ''}
              onChange={(e) => update({ assignee: e.target.value })}
            >
              <option value="">All assignees</option>
              {assigneeOptions.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
          {activeFilters > 0 && (
            <button className="button secondary small" onClick={clearAll}>
              <X size={16} /> Clear
            </button>
          )}
        </div>
        {data && (
          <div className="table-summary">
            <strong>
              {data.total} {data.total === 1 ? 'ticket' : 'tickets'}
            </strong>
            <span className="summary-hint">
              {loading ? (
                <>
                  <LoaderCircle className="spin" size={14} /> Updating…
                </>
              ) : activeFilters ? (
                `${activeFilters} ${activeFilters === 1 ? 'filter' : 'filters'} applied`
              ) : (
                'Most recently updated first'
              )}
            </span>
          </div>
        )}
        <ErrorMessage message={error} retry={reload} />
        {!data && !error && <Skeleton rows={6} />}
        {data && (
          <div className={loading ? 'refreshing' : ''} aria-busy={loading}>
            <TicketTable
              tickets={data.tickets}
              showOwner={admin}
              emptyDescription={
                activeFilters
                  ? 'No tickets match these filters. Try broadening your search.'
                  : 'Create your first ticket to get help from the support team.'
              }
              emptyAction={
                activeFilters ? (
                  <button className="button secondary small" onClick={clearAll}>
                    Reset filters
                  </button>
                ) : (
                  <Link className="button primary small" to="/tickets/new">
                    <Plus size={16} /> Create ticket
                  </Link>
                )
              }
            />
            {data.total > 0 && (
              <div className="pagination">
                <span>
                  Showing {first}–{last} of {data.total} · Page {data.page} of {data.pages}
                </span>
                <div>
                  <button
                    className="button secondary small"
                    disabled={page <= 1 || loading}
                    onClick={() => update({ page: String(page - 1) })}
                  >
                    <ChevronLeft size={17} /> Previous
                  </button>
                  <button
                    className="button secondary small"
                    disabled={page >= data.pages || loading}
                    onClick={() => update({ page: String(page + 1) })}
                  >
                    Next <ChevronRight size={17} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}
