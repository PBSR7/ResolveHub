import { expect, test } from 'vitest';
import { formatRelative, greeting, ticketId, initials } from './tickets';

const now = new Date('2026-12-18T12:00:00Z').getTime();
test('formatRelative produces human friendly times', () => {
  expect(formatRelative(now - 10_000, now)).toBe('just now');
  expect(formatRelative(now - 5 * 60_000, now)).toBe('5 minutes ago');
  expect(formatRelative(now - 3 * 3600_000, now)).toBe('3 hours ago');
  expect(formatRelative(now - 86400_000, now)).toBe('yesterday');
  expect(formatRelative(now - 14 * 86400_000, now)).toBe('2 weeks ago');
  expect(formatRelative(null, now)).toBe('—');
});
test('greeting follows the time of day', () => {
  expect(greeting(new Date(2026, 0, 1, 9))).toBe('Good morning');
  expect(greeting(new Date(2026, 0, 1, 14))).toBe('Good afternoon');
  expect(greeting(new Date(2026, 0, 1, 20))).toBe('Good evening');
});
test('ticket ids and initials', () => {
  expect(ticketId('65f0c0ffee0000000000abcd')).toBe('RH-00ABCD');
  expect(initials('  demo   user extra ')).toBe('DU');
  expect(initials('')).toBe('?');
});
