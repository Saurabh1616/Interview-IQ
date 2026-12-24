import { randomBytes } from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

if (process.env.NODE_ENV !== 'test') {
  // Works whether the process starts in the repo root or in server/.
  dotenv.config({ path: [path.resolve('.env'), path.resolve('../.env')], quiet: true });
}

const optional = z
  .string()
  .trim()
  .optional()
  .transform((v) => v || undefined);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  MONGODB_URI: optional,
  JWT_SECRET: optional,
  CLIENT_URL: z.string().default('http://localhost:5173'),
  SERVER_URL: optional,
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(1),

  AI_PROVIDER: z.enum(['auto', 'gemini', 'groq', 'demo']).default('auto'),
  GEMINI_API_KEY: optional,
  GEMINI_MODEL: z.string().default('gemini-helium'),
  GEMINI_FALLBACK_MODEL: z.string().default('gemini-3.5-flash-lite'),
  GEMINI_EMBEDDING_MODEL: z.string().default('gemini-embedding-2'),
  GROQ_API_KEY: optional,
  GROQ_MODEL: z.string().default('openai/gpt-oss-120b'),
  ATLAS_VECTOR_INDEX: optional,

  CLOUDINARY_CLOUD_NAME: optional,
  CLOUDINARY_API_KEY: optional,
  CLOUDINARY_API_SECRET: optional,

  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,

  SMTP_URL: optional,
  MAIL_FROM: z.string().default('InterviewIQ <no-reply@localhost>'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:\n' + z.prettifyError(parsed.error));
  process.exit(1);
}
const raw = parsed.data;
const isProduction = raw.NODE_ENV === 'production';

if (isProduction) {
  const problems: string[] = [];
  if (!raw.MONGODB_URI) problems.push('MONGODB_URI is required.');
  if (!raw.JWT_SECRET || raw.JWT_SECRET.length < 32) problems.push('JWT_SECRET must be at least 32 characters.');
  if (raw.CLIENT_URL.includes('*')) problems.push('CLIENT_URL must list exact origins, not a wildcard.');
  if (problems.length) {
    console.error('Cannot start in production:\n- ' + problems.join('\n- '));
    process.exit(1);
  }
}

const stripSlash = (s: string) => s.trim().replace(/\/+$/, '');
const clientOrigins = raw.CLIENT_URL.split(',').map(stripSlash).filter(Boolean);

export const env = {
  ...raw,
  isProduction,
  isTest: raw.NODE_ENV === 'test',
  // Outside production a random secret is fine: refresh tokens live in the
  // database, so a restart only costs clients one silent refresh.
  JWT_SECRET: raw.JWT_SECRET ?? randomBytes(48).toString('hex'),
  /** The first origin is the canonical one, used in emailed links. */
  clientUrl: clientOrigins[0] ?? 'http://localhost:5173',
  allowedOrigins: [...clientOrigins, ...(raw.SERVER_URL ? [stripSlash(raw.SERVER_URL)] : [])],
};
