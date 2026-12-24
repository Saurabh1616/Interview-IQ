import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { Session } from '../src/models/Session.js';
import { User } from '../src/models/User.js';
import { PASSWORD, app, client, signedUp } from './helpers.js';

const cookieFrom = (res: request.Response, name: string) =>
  (res.get('Set-Cookie') ?? []).find((c) => c.startsWith(`${name}=`) && !c.startsWith(`${name}=;`));

describe('registration', () => {
  it('creates a user, hashes the password and opens a session', async () => {
    const agent = client();
    const res = await agent.post('/api/auth/register').send({ name: 'Ravi', email: 'Ravi@Example.com', password: PASSWORD });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'ravi@example.com', onboarded: false });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    expect(cookieFrom(res, 'iq_access')).toMatch(/HttpOnly/);
    const user = await User.findOne({ email: 'ravi@example.com' }).select('+passwordHash');
    expect(user!.passwordHash).toMatch(/^\$2/);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });
  it('rejects duplicates, weak passwords and bad emails', async () => {
    const { email } = await signedUp();
    const post = (body: object) => client().post('/api/auth/register').send(body);
    expect((await post({ name: 'A', email, password: PASSWORD })).status).toBe(409);
    expect((await post({ name: 'A', email: 'a@b.co', password: 'short1' })).status).toBe(400);
    const bad = await post({ name: 'A', email: 'nope', password: PASSWORD });
    expect(bad.body.error.details.fields.email).toBeTruthy();
  });
});

describe('login', () => {
  it('accepts the right password and gives the same error for every wrong pair', async () => {
    const { email } = await signedUp();
    const login = (e: string, password: string) => client().post('/api/auth/login').send({ email: e, password });
    expect((await login(email, PASSWORD)).status).toBe(200);
    const wrong = await login(email, 'wrong-pass-1');
    const unknown = await login('nobody@example.com', 'wrong-pass-1');
    expect(wrong.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });
  it('refuses MongoDB operators in place of strings', async () => {
    const res = await client().post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
  });
});

describe('sessions', () => {
  it('blocks protected routes without a session', async () => {
    for (const path of ['/api/auth/me', '/api/resumes', '/api/jobs', '/api/interviews', '/api/analytics/dashboard']) {
      expect((await request(app).get(path)).status).toBe(401);
    }
  });
  it('rejects a forged token', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'iq_access=eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.');
    expect(res.status).toBe(401);
  });
  it('rejects writes without the app header or from another origin', async () => {
    expect((await request(app).post('/api/auth/login').send({})).status).toBe(403);
    expect((await client().post('/api/auth/login').set('Origin', 'https://evil.example').send({})).status).toBe(403);
  });
  it('rotates refresh tokens and revokes the family when an old one is replayed', async () => {
    const { user, email } = await signedUp();
    const login = await client().post('/api/auth/login').send({ email, password: PASSWORD });
    const first = cookieFrom(login, 'iq_refresh')!.split(';')[0]!;
    const use = (cookie: string) => request(app).post('/api/auth/refresh').set('x-requested-with', 'interviewiq').set('Cookie', cookie);

    const rotated = await use(first);
    expect(rotated.status).toBe(200);
    const second = cookieFrom(rotated, 'iq_refresh')!.split(';')[0]!;
    expect(second).not.toBe(first);

    // Within the grace period a parallel tab gets an access token but no new refresh token.
    const parallel = await use(first);
    expect(parallel.status).toBe(200);
    expect(cookieFrom(parallel, 'iq_refresh')).toBeUndefined();

    await Session.updateMany({ userId: user.id, rotatedAt: { $ne: null } }, { rotatedAt: new Date(Date.now() - 60_000) });
    expect((await use(first)).status).toBe(401);
    expect((await use(second)).status).toBe(401);
  });
  it('ends the session on logout', async () => {
    const { agent } = await signedUp();
    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    expect((await agent.post('/api/auth/refresh')).status).toBe(401);
  });
});

describe('password reset', () => {
  it('works once, signs out other devices and does not reveal accounts', async () => {
    const { agent, email } = await signedUp();
    const res = await client().post('/api/auth/forgot-password').send({ email });
    const unknown = await client().post('/api/auth/forgot-password').send({ email: 'ghost@example.com' });
    expect(unknown.body.message).toBe(res.body.message);
    const token = new URL(res.body.devResetLink).hash.replace('#token=', '');
    const reset = () => client().post('/api/auth/reset-password').send({ token, password: 'brand-new-pass-2' });
    expect((await reset()).status).toBe(200);
    expect((await reset()).status).toBe(400);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    expect((await client().post('/api/auth/login').send({ email, password: 'brand-new-pass-2' })).status).toBe(200);
  });
});

describe('profile', () => {
  it('saves onboarding answers and ignores fields it does not own', async () => {
    const { agent } = await signedUp();
    const res = await agent.patch('/api/auth/me').send({ targetRole: 'Data analyst', experienceLevel: 'student', interviewType: 'mixed', onboarded: true, tokenVersion: 99, email: 'x@y.z' });
    expect(res.body.user).toMatchObject({ targetRole: 'Data analyst', interviewType: 'mixed', onboarded: true });
    expect(res.body.user.email).not.toBe('x@y.z');
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });
  it('deletes the account only with the right password', async () => {
    const { agent, email } = await signedUp();
    expect((await agent.delete('/api/auth/me').send({ password: 'nope' })).status).toBe(400);
    expect((await agent.delete('/api/auth/me').send({ password: PASSWORD })).status).toBe(204);
    expect(await User.findOne({ email })).toBeNull();
  });
});
