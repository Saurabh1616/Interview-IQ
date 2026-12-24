import type { NextFunction, Request, Response } from 'express';
import type { UserDoc } from '../models/User.js';
import { env } from '../config/env.js';
import { userFromAccess } from '../services/auth.service.js';
import { AppError, unauthorized } from '../utils/errors.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user: UserDoc;
    }
  }
}

export const ACCESS_COOKIE = 'iq_access';
export const REFRESH_COOKIE = 'iq_refresh';

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = (req.cookies as Record<string, string | undefined>)[ACCESS_COOKIE];
  const user = token ? await userFromAccess(token) : null;
  if (!user) throw unauthorized();
  req.user = user;
  next();
}

/**
 * CSRF guard for cookie authentication, on top of SameSite=Lax: browsers will
 * not let another site send this header without a CORS preflight we refuse.
 */
export function requireTrustedOrigin(req: Request, _res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (req.get('x-requested-with') !== 'interviewiq' || (origin && !env.allowedOrigins.includes(origin))) {
    throw new AppError(403, 'untrusted_origin', 'This request did not come from the InterviewIQ app.');
  }
  next();
}
