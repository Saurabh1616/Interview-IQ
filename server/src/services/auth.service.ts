import { createHash, randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import type { Types } from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { Session } from '../models/Session.js';
import { User, type UserDoc } from '../models/User.js';
import { AppError, conflict, unauthorized } from '../utils/errors.js';
import { mailConfigured, sendPasswordReset } from './mail.service.js';

export const ACCESS_TTL_S = 15 * 60;
export const REFRESH_TTL_S = 30 * 24 * 3600;
/** Two tabs may refresh with the same token at once; that is not theft. */
const ROTATION_GRACE_MS = 20_000;
const ROUNDS = env.isTest ? 4 : 12;

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export const hashPassword = (password: string) => bcrypt.hash(password, ROUNDS);
const decoyHash = hashPassword(randomUUID());

export const signAccess = (user: UserDoc) =>
  jwt.sign({ tv: user.tokenVersion }, env.JWT_SECRET, { subject: user.id, expiresIn: ACCESS_TTL_S, algorithm: 'HS256' });

export async function userFromAccess(token: string): Promise<UserDoc | null> {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as jwt.JwtPayload;
    const user = await User.findById(payload.sub);
    return user && user.tokenVersion === payload.tv ? user : null;
  } catch {
    return null;
  }
}

export async function createRefresh(userId: Types.ObjectId, family: string = randomUUID()): Promise<string> {
  const token = randomBytes(48).toString('base64url');
  await Session.create({ userId, family, tokenHash: sha256(token), expiresAt: new Date(Date.now() + REFRESH_TTL_S * 1000) });
  return token;
}

/** Trades a refresh token for a new pair. Replaying an old token ends every session descended from it. */
export async function rotateRefresh(token: string): Promise<{ user: UserDoc; refresh: string | null }> {
  const expired = () => unauthorized('Your session has expired. Log in again.');
  const tokenHash = sha256(token);
  const session = await Session.findOneAndUpdate({ tokenHash, rotatedAt: null, expiresAt: { $gt: new Date() } }, { rotatedAt: new Date() });
  if (session) {
    const user = await User.findById(session.userId);
    if (!user) throw expired();
    return { user, refresh: await createRefresh(user._id, session.family) };
  }
  const used = await Session.findOne({ tokenHash });
  if (used?.rotatedAt) {
    if (Date.now() - used.rotatedAt.getTime() < ROTATION_GRACE_MS) {
      const user = await User.findById(used.userId);
      if (user) return { user, refresh: null };
    }
    await Session.deleteMany({ family: used.family });
    logger.warn({ userId: String(used.userId) }, 'Refresh token reuse detected, sessions revoked');
  }
  throw expired();
}

export async function revokeRefresh(token: string | undefined) {
  if (!token) return;
  const session = await Session.findOne({ tokenHash: sha256(token) });
  if (session) await Session.deleteMany({ family: session.family });
}

export async function register(name: string, email: string, password: string): Promise<UserDoc> {
  try {
    return await User.create({ name, email, passwordHash: await hashPassword(password) });
  } catch (e) {
    if ((e as { code?: number }).code === 11000) throw conflict('An account with this email already exists. Log in instead.', 'email_taken');
    throw e;
  }
}

export async function login(email: string, password: string): Promise<UserDoc> {
  const user = await User.findOne({ email }).select('+passwordHash');
  // Always compare, so timing does not reveal which emails have accounts.
  const ok = await bcrypt.compare(password, user?.passwordHash ?? (await decoyHash));
  if (!user || !ok) throw new AppError(401, 'invalid_credentials', 'That email and password do not match an account.');
  return user;
}

export async function verifyPassword(userId: Types.ObjectId, password: string) {
  const user = await User.findById(userId).select('+passwordHash');
  return Boolean(user?.passwordHash && (await bcrypt.compare(password, user.passwordHash)));
}

/** Returns a reset link only outside production, when there is no mail server to send it. */
export async function requestPasswordReset(email: string): Promise<string | null> {
  if (env.isProduction && !mailConfigured) {
    throw new AppError(503, 'mail_not_configured', 'Password reset email is not set up on this server yet. Contact the site owner.');
  }
  const user = await User.findOne({ email });
  if (!user) return null;
  const token = randomBytes(32).toString('base64url');
  await User.updateOne({ _id: user._id }, { resetTokenHash: sha256(token), resetTokenExpiresAt: new Date(Date.now() + 3600_000) });
  // The token sits in the fragment, so it never reaches server or proxy logs.
  const link = `${env.clientUrl}/reset-password#token=${token}`;
  if (!mailConfigured) return link;
  void sendPasswordReset(user.email, user.name, link).catch((e: Error) => logger.error({ err: e.message }, 'Reset email failed'));
  return null;
}

export async function resetPassword(token: string, password: string): Promise<void> {
  const user = await User.findOneAndUpdate(
    { resetTokenHash: sha256(token), resetTokenExpiresAt: { $gt: new Date() } },
    { $unset: { resetTokenHash: 1, resetTokenExpiresAt: 1 }, $set: { passwordHash: await hashPassword(password), hasPassword: true }, $inc: { tokenVersion: 1 } },
  );
  if (!user) throw new AppError(400, 'invalid_reset_token', 'This reset link has expired or was already used. Request a new one.');
  await Session.deleteMany({ userId: user._id });
}
