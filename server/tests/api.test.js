import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Ticket } from '../src/models/Ticket.js';

process.env.NODE_ENV = 'test'; // silences the dev-only 'JWT rejected' diagnostics
let mongo, api, user, other, admin, id;
const secret = 'test-only-secret-not-for-production-123456789';
const creds = { name: 'Primary User', email: 'primary@example.com', password: 'testPassword42!' };
const values = {
  title: 'Wi-Fi [broken] in lab',
  description: 'The lab Wi-Fi disconnects every few minutes.',
  category: 'Technical',
  priority: 'High',
};
const auth = (call, token) => call.set('Authorization', `Bearer ${token}`);

before(async () => {
  if (process.env.TEST_MONGODB_URI) {
    // Unique database to avoid modifying existing data.
    await mongoose.connect(process.env.TEST_MONGODB_URI, {
      dbName: `resolvehub_test_${Date.now()}`,
    });
  } else {
    // --nounixsocket is rejected by mongod on Windows (exit code 2), so only pass it elsewhere.
    const args = process.platform === 'win32' ? [] : ['--nounixsocket'];
    mongo = await MongoMemoryServer.create({ instance: { args } });
    await mongoose.connect(mongo.getUri());
  }
  await User.init();
  await Ticket.init();
  api = request(createApp({ jwtSecret: secret }));
});
after(async () => {
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test('health reports a connected MongoDB', async () => {
  const response = await api.get('/api/health').expect(200);
  assert.equal(response.body.database, 'connected');
});
test('registration hashes passwords and never returns hash', async () => {
  const result = await api.post('/api/auth/register').send(creds).expect(201);
  user = result.body.token;
  assert.equal(result.body.user.role, 'user');
  assert.equal(result.body.user.passwordHash, undefined);
  const stored = await User.findOne({ email: creds.email }).select('+passwordHash');
  assert.notEqual(stored.passwordHash, creds.password);
  assert.ok(await bcrypt.compare(creds.password, stored.passwordHash));
});
test('registration rejects duplicate email, invalid input and role escalation', async () => {
  await api
    .post('/api/auth/register')
    .send({ ...creds, email: creds.email.toUpperCase() })
    .expect(409);
  await api
    .post('/api/auth/register')
    .send({ name: 'X', email: 'invalid', password: 'short' })
    .expect(400);
  await api
    .post('/api/auth/register')
    .send({ ...creds, email: 'evil@example.com', role: 'admin' })
    .expect(400);
});
test('login, profile, invalid credentials, expired and missing tokens', async () => {
  const result = await api
    .post('/api/auth/login')
    .send({ email: creds.email, password: creds.password })
    .expect(200);
  await auth(api.get('/api/auth/me'), result.body.token).expect(200);
  await api.post('/api/auth/login').send({ email: creds.email, password: 'incorrect' }).expect(401);
  await api
    .post('/api/auth/login')
    .send({ email: 'missing@example.com', password: 'incorrect' })
    .expect(401);
  await api.get('/api/tickets').expect(401);
  await auth(api.get('/api/tickets'), 'not-a-token').expect(401);
  const expired = jwt.sign({}, secret, {
    subject: result.body.user.id,
    issuer: 'resolvehub',
    expiresIn: -1,
  });
  const expiredResponse = await auth(api.get('/api/tickets'), expired).expect(401);
  assert.match(expiredResponse.body.message, /expired/i);
});
test('JWT: issued token verifies across app instances; mismatched key/issuer/alg are rejected', async () => {
  const { body } = await api
    .post('/api/auth/login')
    .send({ email: creds.email, password: creds.password })
    .expect(200);
  // Same secret, new app instance (simulates a server restart) -> still valid.
  const restarted = request(createApp({ jwtSecret: secret }));
  await auth(restarted.get('/api/auth/me'), body.token).expect(200);
  // Different secret on the server -> the "key mismatch" case must be a clean 401.
  const otherKey = request(createApp({ jwtSecret: 'a-completely-different-secret-0123456789' }));
  await auth(otherKey.get('/api/auth/me'), body.token).expect(401);
  const sub = body.user.id;
  const wrongKey = jwt.sign({}, 'wrong-secret-wrong-secret-wrong-secret!!', {
    subject: sub,
    issuer: 'resolvehub',
  });
  await auth(api.get('/api/auth/me'), wrongKey).expect(401);
  const wrongIssuer = jwt.sign({}, secret, { subject: sub, issuer: 'someone-else' });
  await auth(api.get('/api/auth/me'), wrongIssuer).expect(401);
  const noIssuer = jwt.sign({}, secret, { subject: sub });
  await auth(api.get('/api/auth/me'), noIssuer).expect(401);
  const unsigned = jwt.sign({ sub, iss: 'resolvehub' }, null, { algorithm: 'none' });
  await auth(api.get('/api/auth/me'), unsigned).expect(401);
  const badSubject = jwt.sign({}, secret, { subject: 'not-an-id', issuer: 'resolvehub' });
  await auth(api.get('/api/auth/me'), badSubject).expect(401);
  const ghost = jwt.sign({}, secret, {
    subject: new mongoose.Types.ObjectId().toString(),
    issuer: 'resolvehub',
  });
  await auth(api.get('/api/auth/me'), ghost).expect(401);
});
test('app refuses to start with a missing or short JWT secret', () => {
  assert.throws(() => createApp({ jwtSecret: undefined }), /JWT secret/);
  assert.throws(() => createApp({ jwtSecret: 'short' }), /JWT secret/);
});
test('creates a ticket with server-controlled owner, status and activity', async () => {
  const result = await auth(api.post('/api/tickets'), user).send(values).expect(201);
  id = result.body.ticket._id;
  assert.equal(result.body.ticket.status, 'Open');
  assert.equal(result.body.ticket.activity.length, 1);
  const stored = await Ticket.findById(id).select('+activity');
  assert.equal(stored.title, values.title);
  assert.equal(stored.activity[0].action, 'Created ticket');
  await auth(api.post('/api/tickets'), user)
    .send({ ...values, status: 'Closed' })
    .expect(400);
  await auth(api.post('/api/tickets'), user)
    .send({ ...values, title: 'x' })
    .expect(400);
});
test('list supports literal search, filters and pagination; rejects bad input', async () => {
  const result = await auth(
    api.get('/api/tickets').query({ q: '[broken]', priority: 'High', limit: 1, page: 1 }),
    user,
  ).expect(200);
  assert.equal(result.body.total, 1);
  assert.equal(result.body.tickets[0]._id, id);
  assert.equal(result.body.tickets[0].activity, undefined);
  const none = await auth(api.get('/api/tickets').query({ status: 'Closed' }), user).expect(200);
  assert.equal(none.body.total, 0);
  await auth(api.get('/api/tickets').query({ page: 0 }), user).expect(400);
  await auth(api.get('/api/tickets/not-an-id'), user).expect(400);
});
test('other users cannot view, edit, delete or see counts for the ticket', async () => {
  const response = await api
    .post('/api/auth/register')
    .send({ ...creds, email: 'other@example.com' })
    .expect(201);
  other = response.body.token;
  await auth(api.get(`/api/tickets/${id}`), other).expect(404);
  await auth(api.patch(`/api/tickets/${id}`), other)
    .send({ title: 'Unauthorized change' })
    .expect(404);
  await auth(api.delete(`/api/tickets/${id}`), other).expect(404);
  const list = await auth(api.get('/api/tickets'), other).expect(200);
  assert.equal(list.body.total, 0);
  const stats = await auth(api.get('/api/dashboard/stats'), other).expect(200);
  assert.equal(stats.body.total, 0);
  assert.equal(stats.body.resolutionRate, 0);
});
test('owner updates ticket content but cannot change status', async () => {
  const result = await auth(api.patch(`/api/tickets/${id}`), user)
    .send({ priority: 'Urgent' })
    .expect(200);
  assert.equal(result.body.ticket.priority, 'Urgent');
  await auth(api.patch(`/api/tickets/${id}`), user)
    .send({ status: 'Resolved' })
    .expect(403);
  await auth(api.patch(`/api/tickets/${id}`), user)
    .send({})
    .expect(400);
  await auth(api.patch(`/api/tickets/${id}`), user)
    .send({ createdBy: 'abc' })
    .expect(400);
});
test('admin can view all tickets, resolve and reopen; analytics and activity match MongoDB', async () => {
  const passwordHash = await bcrypt.hash(creds.password, 12);
  await User.create({ name: 'Admin', email: 'admin@example.com', passwordHash, role: 'admin' });
  const result = await api
    .post('/api/auth/login')
    .send({ email: 'admin@example.com', password: creds.password })
    .expect(200);
  admin = result.body.token;
  const list = await auth(api.get('/api/tickets'), admin).expect(200);
  assert.equal(list.body.total, 1);
  const resolved = await auth(api.patch(`/api/tickets/${id}`), admin)
    .send({ status: 'Resolved' })
    .expect(200);
  assert.ok(resolved.body.ticket.resolvedAt);
  const stats = await auth(api.get('/api/dashboard/stats'), admin).expect(200);
  assert.equal(stats.body.byStatus.Resolved, 1);
  assert.equal(stats.body.byPriority.Urgent, 1);
  assert.equal(stats.body.resolutionRate, 100);
  assert.ok(stats.body.averageResolutionHours >= 0);
  const history = await auth(api.get(`/api/tickets/${id}/activity`), user).expect(200);
  assert.equal(history.body.activity.at(-1).action, 'Status: Open → Resolved');
  const reopened = await auth(api.patch(`/api/tickets/${id}`), admin)
    .send({ status: 'Open' })
    .expect(200);
  assert.equal(reopened.body.ticket.resolvedAt, null);
});
test('owner can delete; deleted data and activity are inaccessible', async () => {
  await auth(api.delete(`/api/tickets/${id}`), user).expect(204);
  await auth(api.get(`/api/tickets/${id}`), admin).expect(404);
  assert.equal(await Ticket.findById(id), null);
});
test('malformed JSON and unknown endpoint return JSON errors', async () => {
  await api
    .post('/api/auth/register')
    .set('Content-Type', 'application/json')
    .send('{oops')
    .expect(400);
  const result = await api.get('/api/unknown').expect(404);
  assert.ok(result.body.message);
});
