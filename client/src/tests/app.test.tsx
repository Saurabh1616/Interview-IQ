import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { evaluation, interview, openApp, stubApi, user } from './helpers';

const slow = { timeout: 3000 };

describe('access', () => {
  it('sends signed-out visitors to log in, then back to the page they wanted', async () => {
    const calls = stubApi({ 'POST /auth/login': { body: { user } }, 'GET /jobs': { body: { jobs: [] } } }, null);
    openApp('/jobs');
    await userEvent.type(await screen.findByLabelText('Email', {}, slow), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'practice-9000');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: 'Job descriptions' }, slow)).toBeInTheDocument();
    expect(calls.find((c) => c.key === 'POST /auth/login')?.headers.get('x-requested-with')).toBe('interviewiq');
  });
  it('sends new accounts through setup, which can be skipped', async () => {
    stubApi({ 'PATCH /auth/me': { body: { user } }, 'GET /analytics/dashboard': { status: 500, body: { error: { code: 'X', message: 'Down' } } } }, { ...user, onboarded: false });
    openApp('/dashboard');
    await userEvent.click(await screen.findByRole('button', { name: 'Skip setup' }, slow));
    expect(await screen.findByText('Down', {}, slow)).toBeInTheDocument();
  });
  it('shows validation before sending anything', async () => {
    const calls = stubApi({}, null);
    openApp('/signup');
    await userEvent.click(await screen.findByRole('button', { name: 'Create account' }, slow));
    expect(await screen.findByText('Enter your name.')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(calls.some((c) => c.key === 'POST /auth/register')).toBe(false);
  });
});

describe('Google sign-in', () => {
  const meta = { 'GET /meta': { body: { ai: { configured: true, provider: 'gemini', model: 'test' }, auth: { google: true } } } };
  it('is offered only when the server supports it', async () => {
    stubApi(meta, null);
    const { unmount } = openApp('/login?error=google_cancelled');
    expect(await screen.findByRole('link', { name: 'Continue with Google' }, slow)).toHaveAttribute('href', '/api/auth/google');
    expect(screen.getByText('Google sign-in was cancelled.')).toBeInTheDocument();
    unmount();
    stubApi({}, null);
    openApp('/signup');
    await screen.findByLabelText('Full name', {}, slow);
    expect(screen.queryByRole('link', { name: 'Continue with Google' })).toBeNull();
  });
  it('picks up the session on the way back, and explains a removed password', async () => {
    window.history.replaceState(null, '', '/dashboard#google-linked');
    stubApi({ 'GET /jobs': { body: { jobs: [] } } });
    localStorage.removeItem('iq:session');
    openApp('/jobs');
    expect(await screen.findByRole('heading', { name: 'Job descriptions' }, slow)).toBeInTheDocument();
    expect(screen.getByText(/old password no longer works/)).toBeInTheDocument();
    expect(window.location.hash).toBe('');
    expect(localStorage.getItem('iq:session')).toBe('1');
  });
});

describe('live interview', () => {
  it('submits an answer, shows the notes, and offers the next question', async () => {
    const calls = stubApi({
      'GET /interviews/i1': { body: { interview: interview() } },
      'POST /interviews/i1/answer': (b) => ({ body: { interview: interview({ answers: [{ questionId: 'q1', text: (b as { text: string }).text, source: 'text', skipped: false, seconds: 3 }], evaluations: [evaluation] } as never) } }),
    });
    openApp('/interviews/i1/live');
    const submit = await screen.findByRole('button', { name: 'Submit answer' }, slow);
    expect(submit).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Your answer'), 'I added an index on date.');
    expect(localStorage.getItem('iq:draft:q1')).toBe('I added an index on date.');
    await userEvent.click(submit);
    expect(await screen.findByText('What the index cost.')).toBeInTheDocument();
    expect(screen.getByText('Specific.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next question' })).toBeInTheDocument();
    expect(localStorage.getItem('iq:draft:q1')).toBeNull();
    expect(calls.find((c) => c.key === 'POST /interviews/i1/answer')?.body).toMatchObject({ questionId: 'q1', text: 'I added an index on date.', source: 'text' });
  });
  it('keeps the draft when sending fails', async () => {
    stubApi({ 'GET /interviews/i1': { body: { interview: interview() } }, 'POST /interviews/i1/answer': { status: 500, body: { error: { code: 'X', message: 'Could not save.' } } } });
    openApp('/interviews/i1/live');
    await userEvent.type(await screen.findByLabelText('Your answer', {}, slow), 'My answer');
    await userEvent.click(screen.getByRole('button', { name: 'Submit answer' }));
    expect(await screen.findByText('Could not save.')).toBeInTheDocument();
    expect(screen.getByLabelText('Your answer')).toHaveValue('My answer');
  });
  it('hides voice where the browser cannot do it, and says so before starting', async () => {
    stubApi({ 'GET /interviews/i1': { body: { interview: interview({ status: 'ready', startedAt: null }) } } });
    openApp('/interviews/i1/live');
    expect(await screen.findByText(/cannot turn speech into text/, {}, slow)).toBeInTheDocument();
  });
  it('explains a blocked microphone', async () => {
    class Blocked {
      onerror?: (e: { error: string }) => void;
      onend?: () => void;
      start() { setTimeout(() => (this.onerror?.({ error: 'not-allowed' }), this.onend?.())); }
      stop() {}
      abort() {}
    }
    Object.assign(window, { SpeechRecognition: Blocked });
    try {
      stubApi({ 'GET /interviews/i1': { body: { interview: interview() } } });
      openApp('/interviews/i1/live');
      await userEvent.click(await screen.findByRole('button', { name: 'Speak' }, slow));
      expect(await screen.findByText(/Microphone access is blocked/)).toBeInTheDocument();
    } finally {
      delete (window as { SpeechRecognition?: unknown }).SpeechRecognition;
    }
  });
});

describe('results', () => {
  const done = interview({ status: 'completed', overallScore: 6.5, completedAt: new Date().toISOString(), answers: [{ questionId: 'q1', text: 'I added an index.', source: 'text', skipped: false, seconds: 40 }], evaluations: [evaluation] } as never);
  it('labels demo results as samples', async () => {
    stubApi({ 'GET /interviews/i1': { body: { interview: { ...done, demo: true } } } });
    openApp('/interviews/i1');
    expect(await screen.findByText(/not based on your answers/, {}, slow)).toBeInTheDocument();
    expect(screen.getByText('Sample score out of 10')).toBeInTheDocument();
  });
  it('asks before deleting', async () => {
    const calls = stubApi({ 'GET /interviews/i1': { body: { interview: done } }, 'DELETE /interviews/i1': { body: {} }, 'GET /interviews': { body: { interviews: [], total: 0, page: 1, pages: 1, roles: [] } } });
    openApp('/interviews/i1');
    const buttons = await screen.findAllByRole('button', { name: 'Delete interview' }, slow);
    await userEvent.click(buttons[0]!);
    expect(calls.some((c) => c.key.startsWith('DELETE'))).toBe(false);
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Delete this interview?' })).getByRole('button', { name: 'Delete interview' }));
    await waitFor(() => expect(calls.some((c) => c.key === 'DELETE /interviews/i1')).toBe(true));
    expect(await screen.findByText('No interviews yet', {}, slow)).toBeInTheDocument();
  });
});

it('shows no charts until there is something to compare', async () => {
  stubApi({ 'GET /analytics/progress': { body: { count: 1, trend: [], skills: [], byType: [], comparison: [], criteria: [], change: null, technicalAverage: null, behavioralAverage: null, insights: { strongestCategory: null, needsWork: [], mostImproved: null } } } });
  openApp('/progress');
  expect(await screen.findByText('One more interview to go', {}, slow)).toBeInTheDocument();
});

it('warns across the app when no AI key is set', async () => {
  stubApi({ 'GET /meta': { body: { ai: { configured: false, provider: null, model: null } } }, 'GET /jobs': { body: { jobs: [] } } });
  openApp('/jobs');
  expect(await screen.findByText(/Demo mode: no AI key/, {}, slow)).toBeInTheDocument();
});
