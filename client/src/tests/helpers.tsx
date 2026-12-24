import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import App from '@/App';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import type { Evaluation, Interview, User } from '@/types';

export const user: User = { id: 'u1', name: 'Asha Verma', email: 'asha@example.com', currentRole: '', targetRole: 'Backend developer', experienceLevel: 'entry', interviewType: 'technical', onboarded: true, hasPassword: true };

export const evaluation: Evaluation = {
  questionId: 'q1', engine: 'ai', score: 6.5,
  criteria: { relevance: 7, correctness: 7, clarity: 6, depth: 5, communication: 7, examples: 6 },
  wentWell: ['You named the index you added.'], missing: ['What the index cost.'], improve: ['Give the numbers.'], strongerAnswer: 'I added a compound index.',
  suggestions: ['Time yourself.'], star: null, annotations: [{ quote: 'an index', tone: 'strong', note: 'Specific.' }],
};
export const interview = (over: Partial<Interview> = {}): Interview => ({
  _id: 'i1', targetRole: 'Backend developer', company: '', experienceLevel: 'entry', interviewType: 'technical', difficulty: 'intermediate', questionCount: 5, duration: 20,
  feedbackMode: 'immediate', status: 'in_progress', demo: false, resumeId: null, jobDescriptionId: null, focusSkills: [],
  questions: [{ _id: 'q1', text: 'How did you make reports faster?', category: 'technical', difficulty: 3, skill: 'Indexing', basis: '', kind: 'planned', shift: 'same' }],
  answers: [], evaluations: [], unscored: [], overallScore: null, report: null, timeUp: false,
  startedAt: new Date().toISOString(), completedAt: null, createdAt: new Date().toISOString(), ...over,
} as Interview);

type Reply = { status?: number; body: unknown } | ((body: unknown) => { status?: number; body: unknown });
/** Answers "METHOD /path" from a table, and records what was sent. */
export function stubApi(routes: Record<string, Reply>, signedIn: User | null = user) {
  // The app only asks who is signed in when this browser has signed in before.
  if (signedIn) localStorage.setItem('iq:session', '1');
  const calls: { key: string; body: unknown; headers: Headers }[] = [];
  const all: Record<string, Reply> = {
    'GET /auth/me': signedIn ? { body: { user: signedIn } } : { status: 401, body: { error: { code: 'UNAUTHENTICATED', message: 'Log in to continue.' } } },
    'POST /auth/refresh': { status: 401, body: { error: { code: 'UNAUTHENTICATED', message: 'Log in to continue.' } } },
    'GET /meta': { body: { ai: { configured: true, provider: 'gemini', model: 'test' }, auth: { google: false } } },
    ...routes,
  };
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const key = `${init.method ?? 'GET'} ${String(url).replace(/^.*\/api/, '').split('?')[0]}`;
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
    calls.push({ key, body, headers: new Headers(init.headers) });
    const route = all[key];
    if (!route) throw new Error(`Unexpected request: ${key}`);
    const r = typeof route === 'function' ? route(body) : route;
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200, headers: { 'content-type': 'application/json' } });
  });
  return calls;
}
export function openApp(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ThemeProvider><ToastProvider><AuthProvider><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></AuthProvider></ToastProvider></ThemeProvider>
    </QueryClientProvider>,
  );
}
