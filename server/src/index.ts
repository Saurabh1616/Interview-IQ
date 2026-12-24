import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { aiInfo } from './services/ai/index.js';

try {
  await connectDatabase();
} catch (e) {
  logger.fatal({ err: (e as Error).message }, 'Could not connect to MongoDB');
  process.exit(1);
}

const server = createApp().listen(env.PORT, () => {
  const ai = aiInfo();
  logger.info({ port: env.PORT }, 'API listening');
  if (ai.configured) logger.info({ provider: ai.provider, model: ai.model }, 'AI ready');
  else logger.warn('No AI key found. Running in demo mode: set GEMINI_API_KEY or GROQ_API_KEY for real evaluation.');
});

let stopping = false;
const stop = () => {
  if (stopping) return;
  stopping = true;
  server.close(() => void disconnectDatabase().finally(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
