import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Ticket } from '../src/models/Ticket.js';
import { Comment } from '../src/models/Comment.js';

process.env.NODE_ENV = 'test';
export const secret = 'test-only-secret-not-for-production-123456789';
export const password = 'testPassword42!';
let mongo, connectArgs;

export async function startDatabase() {
  if (process.env.TEST_MONGODB_URI) {
    connectArgs = [
      process.env.TEST_MONGODB_URI,
      { dbName: `resolvehub_test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` },
    ];
  } else {
    const args = process.platform === 'win32' ? [] : ['--nounixsocket'];
    mongo = await MongoMemoryServer.create({ instance: { args } });
    connectArgs = [mongo.getUri()];
  }
  await mongoose.connect(...connectArgs);
  await Promise.all([User.init(), Ticket.init(), Comment.init()]);
  return request(createApp({ jwtSecret: secret }));
}
// Simulate a database outage and recovery without stopping the server process.
export const disconnectDatabase = () => mongoose.disconnect();
export const reconnectDatabase = () => mongoose.connect(...connectArgs);
export async function stopDatabase() {
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}
export const auth = (call, token) => call.set('Authorization', `Bearer ${token}`);

export async function account(api, name, email, role = 'user') {
  if (role === 'admin') {
    const user = await User.create({
      name,
      email,
      role,
      passwordHash: await bcrypt.hash(password, 4),
    });
    const { body } = await api.post('/api/auth/login').send({ email, password }).expect(200);
    return { token: body.token, id: String(user._id) };
  }
  const { body } = await api.post('/api/auth/register').send({ name, email, password }).expect(201);
  return { token: body.token, id: body.user.id };
}
export const ticketValues = {
  title: 'Laptop battery drains fast',
  description: 'The battery goes from full to empty in under an hour.',
  category: 'Technical',
  priority: 'Medium',
};
