import React from 'react';
import { render, screen, cleanup, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';

const api = vi.fn();
let currentUser = { id: 'u1', name: 'Demo User', role: 'user' };
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ api, user: currentUser }) }));
import Comments from './Comments';

afterEach(() => {
  cleanup();
  api.mockReset();
});
const thread = [
  {
    _id: 'c1',
    author: 'u1',
    authorName: 'Demo User',
    authorRole: 'user',
    body: 'Still broken',
    createdAt: new Date().toISOString(),
  },
  {
    _id: 'c2',
    author: 'a1',
    authorName: 'Agent Alice',
    authorRole: 'admin',
    body: 'On it!',
    createdAt: new Date().toISOString(),
  },
];

test('shows the thread with support label and sends a trimmed comment', async () => {
  api.mockImplementation(async (path, options) => {
    if (!options?.method) return { comments: thread };
    return {
      comment: {
        _id: 'c3',
        author: 'u1',
        authorName: 'Demo User',
        authorRole: 'user',
        body: options.body.body,
        createdAt: new Date().toISOString(),
      },
    };
  });
  const onCountChange = vi.fn();
  render(<Comments ticketId="t1" status="Open" onCountChange={onCountChange} />);
  expect(await screen.findByText('On it!')).toBeTruthy();
  expect(screen.getByText('Support')).toBeTruthy();
  expect(screen.getByText('You')).toBeTruthy();
  // Only the requester's own comment is deletable by a regular user.
  expect(screen.getAllByRole('button', { name: 'Delete comment' })).toHaveLength(1);
  const send = screen.getByRole('button', { name: /send/i });
  expect(send.disabled).toBe(true);
  await userEvent.type(screen.getByLabelText('Write a message'), '  More details here  ');
  await userEvent.click(send);
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith('/tickets/t1/comments', {
      method: 'POST',
      body: { body: 'More details here' },
    }),
  );
  expect(await screen.findByText('More details here')).toBeTruthy();
  expect(screen.getByLabelText('Write a message').value).toBe('');
  expect(onCountChange).toHaveBeenCalledWith(1);
});

test('Ctrl+Enter sends and server errors are shown without losing the draft', async () => {
  api.mockImplementation(async (path, options) => {
    if (!options?.method) return { comments: [] };
    throw Object.assign(new Error('This ticket is closed.'), { status: 409 });
  });
  render(<Comments ticketId="t1" status="Open" />);
  expect(await screen.findByText(/No messages yet/)).toBeTruthy();
  const box = screen.getByLabelText('Write a message');
  await userEvent.type(box, 'Hello{Control>}{Enter}{/Control}');
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toContain('This ticket is closed.');
  expect(box.value).toBe('Hello');
});

test('closed tickets show a notice instead of the composer', async () => {
  api.mockResolvedValue({ comments: thread });
  render(<Comments ticketId="t1" status="Closed" />);
  expect(await screen.findByText(/Reopen it to continue/)).toBeTruthy();
  expect(screen.queryByLabelText('Write a message')).toBeNull();
});

test('admins can moderate any comment after confirming', async () => {
  currentUser = { id: 'a9', name: 'Other Agent', role: 'admin' };
  api.mockImplementation(async (path, options) =>
    options?.method === 'DELETE' ? null : { comments: thread },
  );
  render(<Comments ticketId="t1" status="Open" />);
  await screen.findByText('On it!');
  const buttons = screen.getAllByRole('button', { name: 'Delete comment' });
  expect(buttons).toHaveLength(2);
  await userEvent.click(buttons[0]);
  const dialog = screen.getByRole('dialog', { name: 'Delete this comment?' });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete comment' }));
  await waitFor(() => expect(screen.queryByText('Still broken')).toBeNull());
  expect(api).toHaveBeenCalledWith('/tickets/t1/comments/c1', { method: 'DELETE' });
  currentUser = { id: 'u1', name: 'Demo User', role: 'user' };
});
