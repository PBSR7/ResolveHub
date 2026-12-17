import { useState } from 'react';
import { Save } from 'lucide-react';
import { CATEGORIES, PRIORITIES, STATUSES, validateTicket } from '../utils/tickets';
import { ErrorMessage, SelectField } from './Common';
export default function TicketForm({ initial, admin = false, onSave, onCancel }) {
  const [values, setValues] = useState(
    initial
      ? {
          title: initial.title,
          description: initial.description,
          category: initial.category,
          priority: initial.priority,
          ...(admin ? { status: initial.status } : {}),
        }
      : { title: '', description: '', category: 'Technical', priority: 'Medium' },
  );
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const update = (field, value) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };
  async function submit(e) {
    e.preventDefault();
    const invalid = validateTicket(values);
    setErrors(invalid);
    setError('');
    if (Object.keys(invalid).length) return;
    setBusy(true);
    try {
      await onSave({
        ...values,
        title: values.title.trim(),
        description: values.description.trim(),
      });
    } catch (err) {
      setError(err.message);
      setErrors(Object.fromEntries((err.errors || []).map((i) => [i.field, i.message])));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="ticket-form" onSubmit={submit} noValidate>
      <ErrorMessage message={error} />
      <div className="field">
        <label htmlFor="title">
          Ticket title <span>*</span>
        </label>
        <input
          id="title"
          required
          value={values.title}
          onChange={(e) => update('title', e.target.value)}
          maxLength={120}
          placeholder="Summarize your issue"
          aria-invalid={Boolean(errors.title)}
        />
        {errors.title && <small className="field-error">{errors.title}</small>}
      </div>
      <div className="form-grid">
        <SelectField
          label="Category"
          id="category"
          value={values.category}
          onChange={(v) => update('category', v)}
          options={CATEGORIES}
          error={errors.category}
        />
        <SelectField
          label="Priority"
          id="priority"
          value={values.priority}
          onChange={(v) => update('priority', v)}
          options={PRIORITIES}
          error={errors.priority}
        />
      </div>
      {initial && admin && (
        <SelectField
          label="Status"
          id="status"
          value={values.status}
          onChange={(v) => update('status', v)}
          options={STATUSES}
          error={errors.status}
        />
      )}
      <div className="field">
        <label htmlFor="description">
          Description <span>*</span>
        </label>
        <textarea
          id="description"
          required
          rows={7}
          value={values.description}
          onChange={(e) => update('description', e.target.value)}
          maxLength={2000}
          placeholder="Describe the issue, steps to reproduce it, and any relevant context..."
          aria-invalid={Boolean(errors.description)}
        />
        <div className="field-bottom">
          {errors.description ? (
            <small className="field-error">{errors.description}</small>
          ) : (
            <small>Include enough detail for the support team.</small>
          )}
          <small>{values.description.length}/2000</small>
        </div>
      </div>
      <div className="form-actions">
        <button type="button" className="button secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button className="button primary" disabled={busy}>
          <Save size={17} />
          {busy ? 'Saving…' : initial ? 'Save changes' : 'Create ticket'}
        </button>
      </div>
    </form>
  );
}
