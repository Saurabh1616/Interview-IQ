import type { Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

const limiter = (windowMs: number, limit: number, message: string, key?: (req: Request) => string) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.isTest && process.env.ENABLE_RATE_LIMIT !== '1',
    ...(key && { keyGenerator: key }),
    handler: (_req, res) => void res.status(429).json({ error: { code: 'rate_limited', message } }),
  });
const byUser = (req: Request) => req.user.id as string;
const byIpAndEmail = (req: Request) => {
  const email = (req.body as { email?: unknown } | undefined)?.email;
  return `${ipKeyGenerator(req.ip ?? '')}|${typeof email === 'string' ? email.toLowerCase().slice(0, 200) : ''}`;
};

export const apiLimiter = limiter(15 * 60_000, 1500, 'Too many requests. Wait a few minutes, then try again.');
export const authIpLimiter = limiter(15 * 60_000, 100, 'Too many attempts from this network. Try again in 15 minutes.');
export const credentialLimiter = limiter(15 * 60_000, 10, 'Too many attempts. Try again in 15 minutes.', byIpAndEmail);
/** Starting interviews, uploads and analyses: the expensive AI calls. */
export const heavyAILimiter = limiter(60 * 60_000, 30, 'You have reached the hourly limit for this. Try again later.', byUser);
/** Calls made while answering, set so that a normal interview never meets it. */
export const interviewLimiter = limiter(60 * 60_000, 150, 'You have reached the hourly limit for answers. Try again later.', byUser);
