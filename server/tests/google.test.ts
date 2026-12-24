import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import { PASSWORD, client, signedUp } from './helpers.js';

const CLIENT_ID = 'test-client.apps.googleusercontent.com';
beforeEach(() => void Object.assign(env, { GOOGLE_CLIENT_ID: CLIENT_ID, GOOGLE_CLIENT_SECRET: 'test-secret' }));
afterEach(() => {
  Object.assign(env, { GOOGLE_CLIENT_ID: undefined, GOOGLE_CLIENT_SECRET: undefined });
  vi.unstubAllGlobals();
});

/** Goes through sign-in with Google's side played by a stub. */
async function google(claims: Record<string, unknown> = {}, query: (state: string) => string = (s) => `code=abc&state=${s}`) {
  const agent = client();
  const start = await agent.get('/api/auth/google');
  const url = new URL(start.headers.location!);
  const sent: URLSearchParams[] = [];
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    sent.push(init.body as URLSearchParams);
    const payload = { iss: 'https://accounts.google.com', aud: CLIENT_ID, exp: Date.now() / 1000 + 600, nonce: url.searchParams.get('nonce'), sub: 'g-1', email: 'mira@gmail.com', email_verified: true, name: 'Mira Rao', ...claims };
    return Response.json({ id_token: jwt.sign(payload, 'any') });
  });
  const done = await agent.get(`/api/auth/google/callback?${query(url.searchParams.get('state')!)}`);
  return { agent, url, sent, to: done.headers.location!.replace(env.clientUrl, '') };
}

describe('Google sign-in', () => {
  it('is off, and says so, without credentials', async () => {
    Object.assign(env, { GOOGLE_CLIENT_SECRET: undefined });
    expect((await client().get('/api/auth/google')).status).toBe(404);
    expect((await client().get('/api/meta')).body.auth).toEqual({ google: false });
  });
  it('creates an account once, and never puts the secret in the browser', async () => {
    const first = await google();
    expect(first.to).toBe('/dashboard#google');
    expect(first.url.href).not.toContain('test-secret');
    expect(first.url.searchParams.get('redirect_uri')).toBe(`${env.clientUrl}/api/auth/google/callback`);
    expect(first.sent[0]!.get('code_verifier')).toBeTruthy();
    expect((await first.agent.get('/api/auth/me')).body.user).toMatchObject({ name: 'Mira Rao', email: 'mira@gmail.com', hasPassword: false, onboarded: false });
    // The Google id decides, even after the address changes.
    expect((await google({ email: 'mira.new@gmail.com' })).to).toBe('/dashboard#google');
    expect(await User.countDocuments({ googleId: 'g-1' })).toBe(1);
  });
  it.each([
    ['another app’s token', { aud: 'someone-else' }],
    ['a replayed token', { nonce: 'old' }],
    ['an expired token', { exp: 1000 }],
    ['another issuer', { iss: 'https://evil.example' }],
  ])('refuses %s', async (_name, claims) => {
    const { to, agent } = await google(claims);
    expect(to).toBe('/login?error=google_failed');
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
  it('refuses a reply this browser did not ask for, and an unverified email', async () => {
    expect((await google({}, () => 'code=abc&state=forged')).to).toBe('/login?error=google_expired');
    expect((await google({}, (s) => `error=access_denied&state=${s}`)).to).toBe('/login?error=google_cancelled');
    expect((await google({ sub: 'g-2', email: 'x@gmail.com', email_verified: false })).to).toBe('/login?error=google_unverified');
  });
  it('gives the address to its proven owner and locks out whoever registered it first', async () => {
    const squatter = client();
    const email = 'owner@gmail.com';
    await squatter.post('/api/auth/register').send({ name: 'Squatter', email, password: PASSWORD });
    expect((await google({ sub: 'g-3', email })).to).toBe('/dashboard#google-linked');
    expect((await squatter.get('/api/auth/me')).status).toBe(401);
    expect((await squatter.post('/api/auth/refresh')).status).toBe(401);
    expect((await client().post('/api/auth/login').send({ email, password: PASSWORD })).status).toBe(401);
  });
  it('does not take over an account on a mailbox Google does not run', async () => {
    const { agent, email } = await signedUp();
    expect((await google({ sub: 'g-4', email })).to).toBe('/login?error=google_use_password');
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });
  it('confirms account deletion by email when there is no password', async () => {
    const { agent } = await google({ sub: 'g-5', email: 'del@gmail.com' });
    expect((await agent.delete('/api/auth/me').send({ password: 'x' })).status).toBe(400);
    expect((await agent.delete('/api/auth/me').send({ email: 'Del@gmail.com' })).status).toBe(204);
  });
});
