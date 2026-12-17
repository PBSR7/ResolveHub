import React from 'react';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import TicketForm from './TicketForm';
afterEach(cleanup);

test('validates title and description before calling API', async () => {
  const save = vi.fn();
  render(<TicketForm onSave={save} onCancel={() => {}} />);
  await userEvent.click(screen.getByRole('button', { name: 'Create ticket' }));
  expect(screen.getByText('Title must be 5–120 characters.')).toBeTruthy();
  expect(screen.getByText('Description must be 10–2,000 characters.')).toBeTruthy();
  expect(save).not.toHaveBeenCalled();
});
test('submits clean data and selected options', async () => {
  const save = vi.fn().mockResolvedValue();
  render(<TicketForm onSave={save} onCancel={() => {}} />);
  await userEvent.type(screen.getByLabelText(/ticket title/i), '  Printer unavailable  ');
  await userEvent.type(
    screen.getByLabelText(/description/i),
    'Printer is unavailable after reboot.',
  );
  await userEvent.selectOptions(screen.getByLabelText('Category'), 'Facilities');
  await userEvent.selectOptions(screen.getByLabelText('Priority'), 'High');
  await userEvent.click(screen.getByRole('button', { name: 'Create ticket' }));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith({
      title: 'Printer unavailable',
      description: 'Printer is unavailable after reboot.',
      category: 'Facilities',
      priority: 'High',
    }),
  );
});
test('renders status control for admins only; shows error from API', async () => {
  const initial = {
    title: 'Printer issue',
    description: 'Printer is unavailable after reboot.',
    category: 'Facilities',
    priority: 'High',
    status: 'Open',
  };
  const save = vi.fn().mockRejectedValue(new Error('Server unavailable'));
  const { unmount } = render(<TicketForm initial={initial} onSave={save} onCancel={() => {}} />);
  expect(screen.queryByLabelText('Status')).toBeNull();
  unmount();
  render(<TicketForm initial={initial} admin onSave={save} onCancel={() => {}} />);
  await userEvent.selectOptions(screen.getByLabelText('Status'), 'Resolved');
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() =>
    expect(screen.getByRole('alert').textContent).toContain('Server unavailable'),
  );
  expect(save).toHaveBeenCalledWith({ ...initial, status: 'Resolved' });
});
