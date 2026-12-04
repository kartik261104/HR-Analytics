import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

let connectedMode = env.storageMode;

export async function connectDatabase() {
  if (env.storageMode === 'memory') {
    connectedMode = 'memory';
    logger.info('Database initialized in in-memory repository mode');
    return { mode: 'memory' };
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongodbUri, {
    serverSelectionTimeoutMS: 5000,
  });
  connectedMode = 'mongo';
  logger.info('Connected to MongoDB');
  return { mode: 'mongo' };
}

export async function disconnectDatabase() {
  if (connectedMode === 'mongo' && mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseHealth() {
  if (connectedMode === 'memory') {
    return { mode: 'memory', status: 'connected' };
  }
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return {
    mode: 'mongo',
    status: states[mongoose.connection.readyState] || 'unknown',
  };
}
