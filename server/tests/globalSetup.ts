import { MongoMemoryServer } from 'mongodb-memory-server-core';

/** One real MongoDB for the run; each test file gets its own database. Set TEST_MONGODB_URI to use your own server. */
export default async function setup() {
  if (process.env.TEST_MONGODB_URI) return;
  const server = await MongoMemoryServer.create();
  process.env.TEST_MONGODB_URI = server.getUri();
  return async () => {
    await server.stop();
  };
}
