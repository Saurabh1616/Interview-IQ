import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '../middleware/auth.js';
import { Interview } from '../models/Interview.js';
import { JobDescription } from '../models/JobDescription.js';
import { Resume } from '../models/Resume.js';
import { ResumeChunk } from '../models/ResumeChunk.js';
import { Session } from '../models/Session.js';
import type { UserDoc } from '../models/User.js';
import * as auth from '../services/auth.service.js';
import * as google from '../services/google.service.js';
import { removeStoredFile } from '../services/resume.service.js';
import { AppError, notFound, unauthorized } from '../utils/errors.js';
import { deleteAccountBody, forgotBody, loginBody, profileBody, registerBody, resetBody } from '../validators/index.js';

const cookie = { httpOnly: true, secure: env.isProduction, sameSite: 'lax' } as const;
const REFRESH_PATH = '/api/auth';
const cookies = (req: Request) => req.cookies as Record<string, string | undefined>;

const setAccess = (res: Response, user: UserDoc) => res.cookie(ACCESS_COOKIE, auth.signAccess(user), { ...cookie, path: '/', maxAge: auth.ACCESS_TTL_S * 1000 });
const setRefresh = (res: Response, token: string) => res.cookie(REFRESH_COOKIE, token, { ...cookie, path: REFRESH_PATH, maxAge: auth.REFRESH_TTL_S * 1000 });
const clear = (res: Response) => res.clearCookie(ACCESS_COOKIE, { ...cookie, path: '/' }).clearCookie(REFRESH_COOKIE, { ...cookie, path: REFRESH_PATH });

const present = (u: UserDoc) => ({
  id: u.id as string,
  name: u.name,
  email: u.email,
  currentRole: u.currentRole,
  targetRole: u.targetRole,
  experienceLevel: u.experienceLevel,
  interviewType: u.preferences?.interviewType ?? '',
  onboarded: Boolean(u.onboardedAt),
  hasPassword: u.hasPassword,
});

async function openSession(res: Response, user: UserDoc) {
  setAccess(res, user);
  setRefresh(res, await auth.createRefresh(user._id));
}

export async function register(req: Request, res: Response) {
  const { name, email, password } = registerBody.parse(req.body);
  const user = await auth.register(name, email, password);
  await openSession(res, user);
  res.status(201).json({ user: present(user) });
}
export async function login(req: Request, res: Response) {
  const { email, password } = loginBody.parse(req.body);
  const user = await auth.login(email, password);
  await openSession(res, user);
  res.json({ user: present(user) });
}

const GOOGLE_COOKIE = 'iq_google';
const GOOGLE_PATH = '/api/auth/google';
export function googleStart(_req: Request, res: Response) {
  if (!google.googleConfigured()) throw notFound('Google sign-in');
  const attempt = google.newAttempt();
  res.cookie(GOOGLE_COOKIE, google.packAttempt(attempt), { ...cookie, path: GOOGLE_PATH, maxAge: 10 * 60_000 });
  res.redirect(google.authorizeUrl(attempt));
}
/** People arrive here from Google, so every outcome is a page, never JSON. */
export async function googleCallback(req: Request, res: Response) {
  if (!google.googleConfigured()) throw notFound('Google sign-in');
  const attempt = google.unpackAttempt(cookies(req)[GOOGLE_COOKIE]);
  res.clearCookie(GOOGLE_COOKIE, { ...cookie, path: GOOGLE_PATH });
  try {
    const { code, state, error } = req.query;
    if (!attempt || state !== attempt.state) throw new google.GoogleSignInError('google_expired');
    if (error) throw new google.GoogleSignInError(error === 'access_denied' ? 'google_cancelled' : 'google_failed');
    if (typeof code !== 'string') throw new google.GoogleSignInError('google_failed');
    const { user, passwordRemoved } = await google.signInWithGoogle(await google.exchangeCode(code, attempt));
    await openSession(res, user);
    res.redirect(`${env.clientUrl}/dashboard#${passwordRemoved ? 'google-linked' : 'google'}`);
  } catch (e) {
    if (!(e instanceof google.GoogleSignInError)) logger.error({ err: (e as Error).message }, 'Google sign-in failed');
    res.redirect(`${env.clientUrl}/login?error=${e instanceof google.GoogleSignInError ? e.code : 'google_failed'}`);
  }
}
export async function refresh(req: Request, res: Response) {
  const token = cookies(req)[REFRESH_COOKIE];
  if (!token) throw unauthorized();
  try {
    const { user, refresh: next } = await auth.rotateRefresh(token);
    setAccess(res, user);
    if (next) setRefresh(res, next);
    res.json({ user: present(user) });
  } catch (e) {
    clear(res);
    throw e;
  }
}
export async function logout(req: Request, res: Response) {
  await auth.revokeRefresh(cookies(req)[REFRESH_COOKIE]);
  clear(res).status(204).end();
}
export const me = (req: Request, res: Response) => void res.json({ user: present(req.user) });

export async function updateMe(req: Request, res: Response) {
  const { interviewType, onboarded, ...fields } = profileBody.parse(req.body);
  req.user.set(fields);
  if (interviewType !== undefined) req.user.set('preferences.interviewType', interviewType);
  if (onboarded && !req.user.onboardedAt) req.user.onboardedAt = new Date();
  await req.user.save();
  res.json({ user: present(req.user) });
}
export async function forgotPassword(req: Request, res: Response) {
  const link = await auth.requestPasswordReset(forgotBody.parse(req.body).email);
  // The same reply whether or not the account exists.
  res.json({ message: 'If that email has an account, a reset link is on its way.', ...(link && { devResetLink: link }) });
}
export async function resetPassword(req: Request, res: Response) {
  const { token, password } = resetBody.parse(req.body);
  await auth.resetPassword(token, password);
  clear(res).json({ message: 'Password changed. Log in with your new password.' });
}
export async function deleteAccount(req: Request, res: Response) {
  const { password, email } = deleteAccountBody.parse(req.body);
  if (!req.user.hasPassword) {
    if (email !== req.user.email) throw new AppError(400, 'wrong_email', 'That is not the email on this account.');
  } else if (!(await auth.verifyPassword(req.user._id, password))) throw new AppError(400, 'wrong_password', 'That password is not correct.');
  const userId = req.user._id;
  for (const r of await Resume.find({ userId }).select('storageDriver storagePath')) await removeStoredFile(r);
  await Promise.all([Resume, ResumeChunk, JobDescription, Interview, Session].map((m) => (m as typeof Session).deleteMany({ userId })));
  await req.user.deleteOne();
  clear(res).status(204).end();
}
