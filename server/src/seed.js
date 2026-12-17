import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { getConfig } from './config/env.js';
import { connectDB } from './config/db.js';
import { User } from './models/User.js';
import { Ticket } from './models/Ticket.js';
import { Comment } from './models/Comment.js';
import { registration } from './utils/validation.js';

const samples = [
  [
    'VPN disconnects every 15 minutes',
    'The connection drops while accessing internal services; reconnecting only helps briefly.',
    'Technical',
    'High',
    'In progress',
  ],
  [
    'Request access to shared project folder',
    'I need access to the shared folder for the upcoming project review.',
    'Account',
    'Medium',
    'Open',
  ],
  [
    'Duplicate invoice for November',
    'Two invoices appear for the same billing period. Please verify the charges.',
    'Billing',
    'Urgent',
    'Open',
  ],
  [
    'Meeting room projector not working',
    'The projector shows a blank screen even after connecting a laptop.',
    'Facilities',
    'Low',
    'Resolved',
  ],
  [
    'Unable to reset portal password',
    'The password reset email never arrives, even after checking the spam folder.',
    'Account',
    'High',
    'Resolved',
  ],
  [
    'Update contact preferences',
    'Please assist me in updating notification preferences on my account.',
    'Other',
    'Low',
    'Closed',
  ],
  [
    'Dashboard exports an empty report',
    'Downloading the weekly report produces a file with no data rows.',
    'Technical',
    'Medium',
    'In progress',
  ],
  [
    'Clarification on subscription renewal',
    'I would like information about the next renewal date and applicable plan.',
    'Billing',
    'Low',
    'Open',
  ],
];
async function ensureAccount(name, email, password, role) {
  const data = registration.parse({ name, email, password });
  const existing = await User.findOne({ email: data.email });
  if (existing) {
    if (existing.role !== role)
      throw new Error(
        `Account ${data.email} already exists with a different role. Use a new email.`,
      );
    return existing;
  }
  return User.create({
    name: data.name,
    email: data.email,
    passwordHash: await bcrypt.hash(data.password, 12),
    role,
  });
}
try {
  const config = getConfig();
  if (config.production) throw new Error('Demo seeding is disabled in production.');
  const { ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_EMAIL, DEMO_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !DEMO_EMAIL || !DEMO_PASSWORD)
    throw new Error(
      'Set ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_EMAIL and DEMO_PASSWORD in server/.env first.',
    );
  if (ADMIN_EMAIL.trim().toLowerCase() === DEMO_EMAIL.trim().toLowerCase())
    throw new Error('Admin and demo email must differ.');
  await connectDB(config.mongoUri);
  const admin = await ensureAccount('Support Admin', ADMIN_EMAIL, ADMIN_PASSWORD, 'admin');
  const demo = await ensureAccount('Demo User', DEMO_EMAIL, DEMO_PASSWORD, 'user');
  for (const [index, [title, description, category, priority, status]] of samples.entries()) {
    if (await Ticket.exists({ createdBy: demo._id, title })) continue;
    const createdAt = new Date(Date.now() - (index + 1) * 86400000);
    const resolvedAt = ['Resolved', 'Closed'].includes(status)
      ? new Date(createdAt.getTime() + 7200000)
      : null;
    const activity = [
      { actor: demo._id, actorName: demo.name, action: 'Created ticket', at: createdAt },
    ];
    if (status !== 'Open')
      activity.push({
        actor: admin._id,
        actorName: admin.name,
        action: `Status: Open → ${status}`,
        at: resolvedAt || new Date(),
      });
    const ticket = await Ticket.create({
      assignedTo: status === 'Open' && index % 2 === 0 ? null : admin._id,
      title,
      description,
      category,
      priority,
      status,
      createdBy: demo._id,
      resolvedAt,
      createdAt,
      activity,
    });
    // A short example conversation on the first two tickets.
    if (index < 2) {
      const at = (hours) => new Date(createdAt.getTime() + hours * 3600000);
      const thread = [
        [demo, 'Adding detail: this happens on both Wi-Fi and wired connections.', at(1)],
        [admin, 'Thanks — I am looking into it and will update you shortly.', at(2)],
      ];
      await Comment.insertMany(
        thread.map(([user, body, when]) => ({
          ticket: ticket._id,
          author: user._id,
          authorName: user.name,
          authorRole: user.role,
          body,
          createdAt: when,
          updatedAt: when,
        })),
      );
      await Ticket.updateOne(
        { _id: ticket._id },
        { $set: { commentCount: thread.length } },
        { timestamps: false },
      );
    }
  }
  console.log(
    'Seed complete. Sign in with the email/password values in your server/.env. Existing passwords were not reset.',
  );
} catch (error) {
  console.error('Seed failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
