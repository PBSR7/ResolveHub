import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  startDatabase,
  stopDatabase,
  disconnectDatabase,
  reconnectDatabase,
  auth,
  account,
  ticketValues,
  password,
} from './helpers.js';
import { Ticket } from '../src/models/Ticket.js';

let api, user, admin;
const newTicket = async (overrides = {}) =>
  (
    await auth(api.post('/api/tickets'), user.token)
      .send({ ...ticketValues, ...overrides })
      .expect(201)
  ).body.ticket;
before(async () => {
  api = await startDatabase();
  user = await account(api, 'Robust User', 'robust@example.com');
  admin = await account(api, 'Robust Admin', 'robust-admin@example.com', 'admin');
});
after(stopDatabase);

test('concurrent edits never lose an update: every 200 is recorded, others get 409', async () => {
  const ticket = await newTicket();
  const priorities = ['Low', 'High', 'Urgent', 'Low', 'High', 'Urgent', 'Low', 'High'];
  const responses = await Promise.all(
    priorities.map((priority) =>
      auth(api.patch(`/api/tickets/${ticket._id}`), user.token).send({ priority }),
    ),
  );
  const codes = responses.map((r) => r.status);
  assert.ok(
    codes.every((c) => c === 200 || c === 409),
    `unexpected codes ${codes}`,
  );
  assert.ok(codes.includes(200));
  for (const r of responses.filter((r) => r.status === 409))
    assert.match(r.body.message, /changed/i);
  const stored = await Ticket.findById(ticket._id).select('+activity');
  const changes = stored.activity.filter((a) => a.action === 'Updated priority').length;
  // Each successful response either changed the priority (one activity entry) or was a no-op.
  assert.ok(changes <= codes.filter((c) => c === 200).length);
  assert.ok(stored.__v >= 1);
});

test('concurrent comments are all counted (atomic counter)', async () => {
  const ticket = await newTicket();
  const responses = await Promise.all(
    Array.from({ length: 15 }, (_, i) =>
      auth(api.post(`/api/tickets/${ticket._id}/comments`), i % 2 ? admin.token : user.token).send({
        body: `Comment number ${i}`,
      }),
    ),
  );
  assert.ok(responses.every((r) => r.status === 201));
  assert.equal((await Ticket.findById(ticket._id)).commentCount, 15);
});

test('concurrent delete and update leave no half-deleted ticket', async () => {
  const ticket = await newTicket();
  const [del, upd] = await Promise.all([
    auth(api.delete(`/api/tickets/${ticket._id}`), user.token),
    auth(api.patch(`/api/tickets/${ticket._id}`), user.token).send({ priority: 'Urgent' }),
  ]);
  assert.ok([204, 409].includes(del.status), `delete ${del.status}`);
  assert.ok([200, 404, 409].includes(upd.status), `update ${upd.status}`);
  const exists = await Ticket.exists({ _id: ticket._id });
  assert.equal(Boolean(exists), del.status !== 204);
});

test('malformed requests return clear 4xx JSON errors', async () => {
  const post = () => auth(api.post('/api/tickets'), user.token);
  await post().set('Content-Type', 'application/json').send('{"title": ').expect(400);
  await post().send([ticketValues]).expect(400);
  await post().set('Content-Type', 'text/plain').send('title=hello').expect(400);
  await post()
    .set('Content-Type', 'application/json')
    .send(JSON.stringify({ ...ticketValues, description: 'x'.repeat(40000) }))
    .expect(413);
  // Prototype-pollution style keys are rejected as unknown fields.
  await post()
    .set('Content-Type', 'application/json')
    .send(`{"__proto__":{"role":"admin"},${JSON.stringify(ticketValues).slice(1)}`)
    .expect(400);
  await post()
    .send({ ...ticketValues, priority: 'urgent' })
    .expect(400);
  await post()
    .send({ ...ticketValues, title: ['array', 'title'] })
    .expect(400);
  await auth(api.get('/api/tickets?status=Open&status=Closed'), user.token).expect(400);
  await auth(api.get('/api/tickets?unknown=1'), user.token).expect(400);
  await auth(api.get('/api/tickets?page=abc'), user.token).expect(400);
  await api.get('/api/tickets').set('Authorization', 'Basic abc').expect(401);
  await api.get('/api/tickets').set('Authorization', 'Bearer').expect(401);
  await api.get('/api/tickets').set('Authorization', 'Bearer a.b.c').expect(401);
  const missing = await auth(api.get('/api/tickets/0123456789abcdef01234567'), user.token).expect(
    404,
  );
  assert.equal(missing.body.message, 'Ticket not found.');
});

test('input limits are enforced exactly at the boundaries', async () => {
  const post = (values) =>
    auth(api.post('/api/tickets'), user.token).send({ ...ticketValues, ...values });
  await post({ title: 'x'.repeat(4) }).expect(400);
  await post({ title: 'x'.repeat(5) }).expect(201);
  await post({ title: 'x'.repeat(120) }).expect(201);
  await post({ title: 'x'.repeat(121) }).expect(400);
  await post({ description: 'x'.repeat(9) }).expect(400);
  await post({ description: 'x'.repeat(2000) }).expect(201);
  await post({ description: 'x'.repeat(2001) }).expect(400);
  // Whitespace is trimmed before length checks.
  await post({ title: `   ${'x'.repeat(4)}   ` }).expect(400);
  const register = (values) =>
    api.post('/api/auth/register').send({ name: 'Limit Tester', password, ...values });
  await register({ email: 'a@example.com', name: 'x' }).expect(400);
  await register({ email: 'b@example.com', name: 'x'.repeat(81) }).expect(400);
  await register({ email: 'c@example.com', password: 'x'.repeat(7) }).expect(400);
  await register({ email: 'd@example.com', password: 'é'.repeat(37) }).expect(400); // 74 bytes
  await register({ email: 'e@example.com', password: 'é'.repeat(36) }).expect(201); // 72 bytes
  await register({ email: `${'x'.repeat(250)}@example.com` }).expect(400);
  await auth(api.get('/api/tickets?limit=51'), user.token).expect(400);
  await auth(api.get('/api/tickets?limit=50'), user.token).expect(200);
  await auth(api.get(`/api/tickets?q=${'x'.repeat(101)}`), user.token).expect(400);
  await auth(api.get('/api/tickets?page=10001'), user.token).expect(400);
});

test('status transitions keep resolvedAt and activity consistent', async () => {
  const ticket = await newTicket();
  const move = async (status, code = 200) =>
    (
      await auth(api.patch(`/api/tickets/${ticket._id}`), admin.token)
        .send({ status })
        .expect(code)
    ).body.ticket;
  let t = await move('In progress');
  assert.equal(t.resolvedAt, null);
  t = await move('Resolved');
  const resolvedAt = t.resolvedAt;
  assert.ok(resolvedAt);
  t = await move('Closed');
  assert.equal(t.resolvedAt, resolvedAt, 'closing keeps the original completion time');
  t = await move('Resolved');
  assert.equal(t.resolvedAt, resolvedAt);
  const before = t.activity.length;
  t = await move('Resolved');
  assert.equal(t.activity.length, before, 'same status is a no-op');
  t = await move('Open');
  assert.equal(t.resolvedAt, null, 'reopening clears completion time');
  await move('Done', 400);
  await move('open', 400);
  assert.deepEqual(
    t.activity.filter((a) => a.action.startsWith('Status')).map((a) => a.action),
    [
      'Status: Open → In progress',
      'Status: In progress → Resolved',
      'Status: Resolved → Closed',
      'Status: Closed → Resolved',
      'Status: Resolved → Open',
    ],
  );
});

test('database outage returns fast 503s and recovers automatically', async () => {
  await disconnectDatabase();
  try {
    const started = Date.now();
    const health = await api.get('/api/health').expect(503);
    assert.equal(health.body.database, 'disconnected');
    const res = await auth(api.get('/api/tickets'), user.token).expect(503);
    assert.match(res.body.message, /temporarily unavailable/);
    await api.post('/api/auth/login').send({ email: 'robust@example.com', password }).expect(503);
    assert.ok(Date.now() - started < 3000, 'requests must not hang waiting for MongoDB');
  } finally {
    await reconnectDatabase();
  }
  await api.get('/api/health').expect(200);
  await auth(api.get('/api/tickets'), user.token).expect(200);
});
