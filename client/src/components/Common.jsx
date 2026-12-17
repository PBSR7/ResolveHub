import { useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, Circle, Clock3, LoaderCircle, X, XCircle } from 'lucide-react';
import { formatRelative, formatTime, slug } from '../utils/tickets';
export function StatusBadge({ value }) {
  const Icon =
    { Open: Circle, 'In progress': Clock3, Resolved: CheckCircle2, Closed: XCircle }[value] ||
    Circle;
  return (
    <span className={`badge status-${slug(value)}`}>
      <Icon size={13} />
      {value}
    </span>
  );
}
export function PriorityBadge({ value }) {
  return (
    <span className={`badge priority-${slug(value)}`}>
      <span className="priority-dot" />
      {value}
    </span>
  );
}
export function Loading({ label = 'Loading…' }) {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" size={23} />
      {label}
    </div>
  );
}
export function ErrorMessage({ message, retry }) {
  if (!message) return null;
  return (
    <div role="alert" className="error-message">
      <AlertCircle size={18} />
      <span>{message}</span>
      {retry && (
        <button className="text-button" onClick={retry}>
          Retry
        </button>
      )}
    </div>
  );
}
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon size={28} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function SelectField({ label, value, onChange, options, id, error, disabled = false }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-invalid={Boolean(error)}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {error && <small className="field-error">{error}</small>}
    </div>
  );
}

export function SuccessMessage({ message, onDismiss, timeout = 6000 }) {
  useEffect(() => {
    if (!message || !onDismiss) return;
    const timer = setTimeout(onDismiss, timeout);
    return () => clearTimeout(timer);
  }, [message, onDismiss, timeout]);
  if (!message) return null;
  return (
    <div className="success-message" role="status">
      <CheckCircle2 size={18} />
      <span>{message}</span>
      {onDismiss && (
        <button className="icon-button dismiss" onClick={onDismiss} aria-label="Dismiss message">
          <X size={16} />
        </button>
      )}
    </div>
  );
}
export function RelativeTime({ value }) {
  if (!value) return <span>—</span>;
  return (
    <time dateTime={new Date(value).toISOString()} title={formatTime(value)}>
      {formatRelative(value)}
    </time>
  );
}
export function Skeleton({ rows = 5, className = '' }) {
  return (
    <div className={`skeleton-list ${className}`} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton-row">
          <span className="skeleton" style={{ width: `${55 - (i % 3) * 10}%` }} />
          <span className="skeleton short" />
          <span className="skeleton short" />
        </div>
      ))}
    </div>
  );
}
export function Modal({ title, children, onClose, busy = false }) {
  const panel = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    panel.current?.querySelector('button')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previous?.focus?.();
    };
  }, [onClose, busy]);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        ref={panel}
      >
        <h2 id="modal-title">{title}</h2>
        {children}
      </div>
    </div>
  );
}
