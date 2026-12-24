import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { afterAll, beforeAll } from 'vitest';
import { setProviders } from '../src/services/ai/index.js';

beforeAll(async () => {
  setProviders([]);
  await mongoose.connect(process.env.TEST_MONGODB_URI!, { dbName: `iq_${randomUUID().slice(0, 8)}` });
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
});
afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
