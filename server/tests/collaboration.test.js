import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { startDatabase, stopDatabase, auth, account, ticketValues } from './helpers.js';
import { Comment } from '../src/models/Comment.js';
import { Ticket } from '../src/models/Ticket.js';

let api, owner, stranger, agent, agent2, ticketId;
before(async () => {
  api = await startDatabase();
  owner = await account(api, 'Owner User', 'owner@example.com');
  stranger = await account(api, 'Other User', 'stranger@example.com');
  agent = await account(api, 'Agent Alice', 'alice@example.com', 'admin');
  agent2 = await account(api, 'Agent Bob', 'bob@example.com', 'admin');
  const { body } = await auth(api.post('/api/tickets'), owner.token).send(ticketValues).expect(201);
  ticketId = body.ticket._id;
  assert.equal(body.ticket.assignedTo, null);
  assert.equal(body.ticket.commentCount, 0);
});
after(stopDatabase);

test('owner and agent can hold a conversation with ordered, timestamped comments', async () => {
  const first = await auth(api.post(`/api/tickets/${ticketId}/comments`), owner.token)
    .send({ body: '  It started after the last update.  ' })
    .expect(201);
  assert.equal(first.body.comment.body, 'It started after the last update.');
  assert.equal(first.body.comment.authorName, 'Owner User');
  assert.equal(first.body.comment.authorRole, 'user');
  assert.ok(Date.parse(first.body.comment.createdAt));
  await auth(api.post(`/api/tickets/${ticketId}/comments`), agent.token)
    .send({ body: 'Thanks, checking the battery report now.' })
    .expect(201);
  const { body } = await auth(api.get(`/api/tickets/${ticketId}/comments`), owner.token).expect(
    200,
  );
  assert.deepEqual(
    body.comments.map((c) => c.authorRole),
    ['user', 'admin'],
  );
  const stored = await Ticket.findById(ticketId);
  assert.equal(stored.commentCount, 2);
});

test('comment validation: empty, whitespace, too long, unknown fields and bad IDs', async () => {
  const url = `/api/tickets/${ticketId}/comments`;
  await auth(api.post(url), owner.token).send({ body: '' }).expect(400);
  await auth(api.post(url), owner.token).send({ body: '    ' }).expect(400);
  await auth(api.post(url), owner.token)
    .send({ body: 'x'.repeat(2001) })
    .expect(400);
  await auth(api.post(url), owner.token)
    .send({ body: 'x'.repeat(2000) })
    .expect(201);
  await auth(api.post(url), owner.token).send({ body: 'hi', authorRole: 'admin' }).expect(400);
  await auth(api.post(url), owner.token).send({ body: 42 }).expect(400);
  await auth(api.post('/api/tickets/not-an-id/comments'), owner.token)
    .send({ body: 'hi' })
    .expect(400);
  await auth(api.delete(`/api/tickets/${ticketId}/comments/bad`), owner.token).expect(400);
});

test('comment authorization: other users cannot read, write or delete', async () => {
  await auth(api.get(`/api/tickets/${ticketId}/comments`), stranger.token).expect(404);
  await auth(api.post(`/api/tickets/${ticketId}/comments`), stranger.token)
    .send({ body: 'Sneaky' })
    .expect(404);
  await api.get(`/api/tickets/${ticketId}/comments`).expect(401);
  const agentComment = await Comment.findOne({ authorRole: 'admin' });
  await auth(
    api.delete(`/api/tickets/${ticketId}/comments/${agentComment._id}`),
    stranger.token,
  ).expect(404);
  // The ticket owner may not delete the agent's comment...
  await auth(
    api.delete(`/api/tickets/${ticketId}/comments/${agentComment._id}`),
    owner.token,
  ).expect(403);
  // ...but may delete their own, and admins may moderate any comment.
  const own = await Comment.findOne({ authorRole: 'user' });
  await auth(api.delete(`/api/tickets/${ticketId}/comments/${own._id}`), owner.token).expect(204);
  await auth(
    api.delete(`/api/tickets/${ticketId}/comments/${agentComment._id}`),
    agent.token,
  ).expect(204);
  await auth(api.delete(`/api/tickets/${ticketId}/comments/${own._id}`), agent.token).expect(404);
  assert.equal((await Ticket.findById(ticketId)).commentCount, 1);
});

test('closed tickets reject new comments until reopened', async () => {
  const url = `/api/tickets/${ticketId}/comments`;
  await auth(api.patch(`/api/tickets/${ticketId}`), agent.token)
    .send({ status: 'Closed' })
    .expect(200);
  const closed = await auth(api.post(url), owner.token).send({ body: 'Still broken' }).expect(409);
  assert.match(closed.body.message, /closed/i);
  await auth(api.patch(`/api/tickets/${ticketId}`), agent.token)
    .send({ status: 'Open' })
    .expect(200);
  await auth(api.post(url), owner.token).send({ body: 'Still broken' }).expect(201);
});

test('admins assign tickets to agents; assignment is recorded and filterable', async () => {
  const url = `/api/tickets/${ticketId}`;
  const assigned = await auth(api.patch(url), agent.token)
    .send({ assignedTo: agent2.id.toUpperCase() })
    .expect(200);
  assert.equal(assigned.body.ticket.assignedTo.name, 'Agent Bob');
  assert.equal(assigned.body.ticket.activity.at(-1).action, 'Assigned to Agent Bob');
  // Re-sending the same assignee is a no-op (no duplicate activity).
  const again = await auth(api.patch(url), agent.token).send({ assignedTo: agent2.id }).expect(200);
  assert.equal(again.body.ticket.activity.length, assigned.body.ticket.activity.length);
  const mine = await auth(api.get('/api/tickets?assignee=me'), agent2.token).expect(200);
  assert.equal(mine.body.total, 1);
  assert.equal(mine.body.tickets[0].assignedTo.name, 'Agent Bob');
  const unassigned = await auth(api.get('/api/tickets?assignee=unassigned'), agent.token).expect(
    200,
  );
  assert.equal(unassigned.body.total, 0);
  await auth(api.get('/api/tickets?assignee=nobody'), agent.token).expect(400);
  const cleared = await auth(api.patch(url), agent.token).send({ assignedTo: null }).expect(200);
  assert.equal(cleared.body.ticket.assignedTo, null);
  assert.equal(cleared.body.ticket.activity.at(-1).action, 'Removed assignee');
});

test('assignment rules: only admins assign, and only to agent accounts', async () => {
  const url = `/api/tickets/${ticketId}`;
  await auth(api.patch(url), owner.token).send({ assignedTo: agent.id }).expect(403);
  const toUser = await auth(api.patch(url), agent.token).send({ assignedTo: owner.id }).expect(400);
  assert.match(toUser.body.message, /support agent/);
  await auth(api.patch(url), agent.token)
    .send({ assignedTo: '0123456789abcdef01234567' })
    .expect(400);
  await auth(api.patch(url), agent.token).send({ assignedTo: 'abc' }).expect(400);
});

test('agent directory is admin-only', async () => {
  const { body } = await auth(api.get('/api/users/agents'), agent.token).expect(200);
  assert.deepEqual(
    body.agents.map((a) => a.name),
    ['Agent Alice', 'Agent Bob'],
  );
  assert.equal(body.agents[0].passwordHash, undefined);
  await auth(api.get('/api/users/agents'), owner.token).expect(403);
  await api.get('/api/users/agents').expect(401);
});

test('dashboard reports the unassigned queue and my assignments', async () => {
  const before = await auth(api.get('/api/dashboard/stats'), agent.token).expect(200);
  assert.equal(before.body.activeUnassigned, 1);
  assert.equal(before.body.activeAssignedToMe, 0);
  await auth(api.patch(`/api/tickets/${ticketId}`), agent.token)
    .send({ assignedTo: agent.id })
    .expect(200);
  // A legacy ticket stored before assignment existed (no assignedTo/commentCount fields).
  const legacy = await Ticket.collection.insertOne({
    ...ticketValues,
    status: 'Open',
    createdBy: new Ticket.base.Types.ObjectId(owner.id),
    resolvedAt: null,
    activity: [],
    createdAt: new Date(0),
    updatedAt: new Date(0),
    __v: 0,
  });
  const after = await auth(api.get('/api/dashboard/stats'), agent.token).expect(200);
  assert.equal(after.body.activeUnassigned, 1, 'legacy ticket counts as unassigned');
  const legacyList = await auth(api.get('/api/tickets?assignee=unassigned'), agent.token).expect(
    200,
  );
  assert.equal(legacyList.body.total, 1);
  await Ticket.deleteOne({ _id: legacy.insertedId });
  assert.equal(after.body.activeAssignedToMe, 1);
  assert.equal(after.body.recent[0].assignedTo.name, 'Agent Alice');
  assert.equal(after.body.recent[0].commentCount, 2);
});

test('deleting a ticket also deletes its comments', async () => {
  assert.ok((await Comment.countDocuments({ ticket: ticketId })) > 0);
  await auth(api.delete(`/api/tickets/${ticketId}`), owner.token).expect(204);
  assert.equal(await Comment.countDocuments({ ticket: ticketId }), 0);
  await auth(api.get(`/api/tickets/${ticketId}/comments`), owner.token).expect(404);
});
