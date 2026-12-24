import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

let stopLocalDb: (() => Promise<unknown>) | undefined;

/**
 * With no MONGODB_URI outside production, start a local MongoDB whose data is
 * kept in .data/db, so a fresh clone runs without any database setup.
 */
async function startLocalDatabase(): Promise<string> {
  const { MongoMemoryServer } = await import('mongodb-memory-server-core');
  const dbPath = path.resolve('.data/db');
  await mkdir(dbPath, { recursive: true });
  const server = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger', dbName: 'interviewiq' } });
  stopLocalDb = () => server.stop({ doCleanup: false });
  logger.warn('MONGODB_URI is not set. Using a local database stored in server/.data/db');
  return server.getUri('interviewiq');
}

export async function connectDatabase(uri = env.MONGODB_URI): Promise<void> {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri ?? (await startLocalDatabase()), { serverSelectionTimeoutMS: 10_000 });
  logger.info('Database connected');
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  await stopLocalDb?.();
}

export const databaseReady = () => mongoose.connection.readyState === 1;
