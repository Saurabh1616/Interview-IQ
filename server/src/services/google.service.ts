import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { Session } from '../models/Session.js';
import { User, type UserDoc } from '../models/User.js';

const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

export const googleConfigured = () => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
/** Must be registered, letter for letter, on the Google OAuth client. */
const redirectUri = () => `${env.clientUrl}/api/auth/google/callback`;

export type GoogleFailure = 'google_cancelled' | 'google_expired' | 'google_failed' | 'google_unverified' | 'google_use_password';
export class GoogleSignInError extends Error {
  constructor(public code: GoogleFailure) {
    super(code);
  }
}

/** Secrets for one sign-in attempt. They wait in a cookie, tying the reply to the browser that asked. */
export interface Attempt {
  state: string;
  nonce: string;
  verifier: string;
}
export const newAttempt = (): Attempt => {
  const random = () => randomBytes(32).toString('base64url');
  return { state: random(), nonce: random(), verifier: random() };
};
export const packAttempt = (a: Attempt) => [a.state, a.nonce, a.verifier].join('.');
export function unpackAttempt(cookie: string | undefined): Attempt | null {
  const [state, nonce, verifier] = cookie?.split('.') ?? [];
  return state && nonce && verifier ? { state, nonce, verifier } : null;
}

export function authorizeUrl(a: Attempt): string {
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    state: a.state,
    nonce: a.nonce,
    code_challenge: createHash('sha256').update(a.verifier).digest('base64url'),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });
  return `${AUTHORIZE_URL}?${params}`;
}

const claimsSchema = z.object({
  iss: z.enum(['https://accounts.google.com', 'accounts.google.com']),
  aud: z.string(),
  exp: z.number(),
  nonce: z.string(),
  sub: z.string().min(1).max(255),
  email: z.email().transform((e) => e.toLowerCase()),
  email_verified: z.union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')]).default(false),
  name: z.string().trim().optional(),
  hd: z.string().optional(),
});
export type GoogleClaims = z.infer<typeof claimsSchema>;

export async function exchangeCode(code: string, attempt: Attempt): Promise<GoogleClaims> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID!,
      client_secret: env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri(),
      grant_type: 'authorization_code',
      code_verifier: attempt.verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res?.ok) {
    const reason = z.object({ error: z.string().max(60) }).safeParse(await res?.json().catch(() => null));
    logger.warn({ status: res?.status, reason: reason.data?.error }, 'Google token exchange failed');
    throw new GoogleSignInError('google_failed');
  }
  const body = (await res.json().catch(() => null)) as { id_token?: string } | null;
  // Fetched straight from Google over TLS, so the claims need checking but not the signature.
  const claims = claimsSchema.safeParse(body?.id_token ? jwt.decode(body.id_token) : null);
  if (!claims.success || claims.data.aud !== env.GOOGLE_CLIENT_ID || claims.data.nonce !== attempt.nonce || claims.data.exp * 1000 < Date.now()) {
    logger.warn('Google ID token rejected');
    throw new GoogleSignInError('google_failed');
  }
  return claims.data;
}

/** Google runs these mailboxes itself, so its word on who owns the address is current. */
const googleHostsMailbox = (c: GoogleClaims) => c.email.endsWith('@gmail.com') || Boolean(c.hd);

export async function signInWithGoogle(c: GoogleClaims): Promise<{ user: UserDoc; passwordRemoved: boolean }> {
  const known = await User.findOne({ googleId: c.sub });
  if (known) return { user: known, passwordRemoved: false };
  if (!c.email_verified) throw new GoogleSignInError('google_unverified');

  const existing = await User.findOne({ email: c.email });
  if (!existing) {
    const name = (c.name || c.email.split('@')[0]!).slice(0, 80);
    return { user: await User.create({ name, email: c.email, googleId: c.sub, hasPassword: false }), passwordRemoved: false };
  }
  if (existing.googleId || !googleHostsMailbox(c)) throw new GoogleSignInError('google_use_password');

  // Password sign-up never proved who owns this address, and Google just has.
  // Whoever set the old password may be someone else, so it stops working.
  const user = await User.findOneAndUpdate(
    { _id: existing._id, googleId: { $exists: false } },
    { $set: { googleId: c.sub, hasPassword: false }, $unset: { passwordHash: 1, resetTokenHash: 1, resetTokenExpiresAt: 1 }, $inc: { tokenVersion: 1 } },
    { returnDocument: 'after' },
  );
  if (!user) throw new GoogleSignInError('google_failed');
  await Session.deleteMany({ userId: user._id });
  return { user, passwordRemoved: true };
}
