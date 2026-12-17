export const STATUSES = ['Open', 'In progress', 'Resolved', 'Closed'];
export const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
export const CATEGORIES = ['Technical', 'Account', 'Billing', 'Facilities', 'Other'];
export const slug = (value) => value.toLowerCase().replace(/\s+/g, '-');
export const ticketId = (id) => 'RH-' + String(id).slice(-6).toUpperCase();
export const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(
        new Date(value),
      )
    : '—';
export const formatTime = (value) =>
  value
    ? new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(value))
    : '—';
export const initials = (name) =>
  name
    ?.trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('') || '?';
export function validateTicket(values) {
  const errors = {};
  if (values.title.trim().length < 5 || values.title.trim().length > 120)
    errors.title = 'Title must be 5–120 characters.';
  if (values.description.trim().length < 10 || values.description.trim().length > 2000)
    errors.description = 'Description must be 10–2,000 characters.';
  if (!CATEGORIES.includes(values.category)) errors.category = 'Choose a category.';
  if (!PRIORITIES.includes(values.priority)) errors.priority = 'Choose a priority.';
  return errors;
}
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const UNITS = [
  ['year', 31536000],
  ['month', 2592000],
  ['week', 604800],
  ['day', 86400],
  ['hour', 3600],
  ['minute', 60],
];
export function formatRelative(value, now = Date.now()) {
  if (!value) return '—';
  const seconds = Math.round((new Date(value).getTime() - now) / 1000);
  if (Math.abs(seconds) < 45) return 'just now';
  for (const [unit, size] of UNITS)
    if (Math.abs(seconds) >= size || unit === 'minute')
      return relative.format(Math.round(seconds / size), unit);
}
export function greeting(date = new Date()) {
  const hour = date.getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}
