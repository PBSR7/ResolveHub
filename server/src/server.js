import mongoose from 'mongoose';
import { getConfig } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

try {
  const config = getConfig();
  mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected.'));
  mongoose.connection.on('reconnected', () => console.log('MongoDB reconnected.'));
  await connectDB(config.mongoUri);
  const server = createApp(config).listen(config.port, () =>
    console.log(`ResolveHub API listening at http://localhost:${config.port}`),
  );
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () =>
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      }),
    );
  }
} catch (error) {
  console.error('Startup failed:', error.message);
  process.exitCode = 1;
  await mongoose.disconnect();
}
