import type { Answer, Dashboard, Interview, InterviewSummary, Job, JobSummary, Meta, Progress, Resume, ResumeSummary, User } from '@/types';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

let onSignedOut: () => void = () => {};
export const setSignedOutHandler = (fn: () => void) => {
  onSignedOut = fn;
};

const send = (path: string, init: RequestInit) =>
  fetch(`/api${path}`, { ...init, credentials: 'same-origin', headers: { 'x-requested-with': 'interviewiq', ...init.headers } });

let refreshing: Promise<boolean> | null = null;
/** Many requests may fail at once when the access token expires; they share one refresh. */
const refreshSession = () => (refreshing ??= send('/auth/refresh', { method: 'POST' }).then((r) => r.ok, () => false).finally(() => (refreshing = null)));

const PUBLIC = ['/auth/login', '/auth/register', '/auth/forgot-password', '/auth/reset-password', '/meta'];

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method };
  if (body instanceof FormData) init.body = body;
  else if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers = { 'content-type': 'application/json' };
  }
  let res: Response;
  try {
    res = await send(path, init);
    if (res.status === 401 && !PUBLIC.includes(path)) {
      if (await refreshSession()) res = await send(path, init);
      if (res.status === 401) onSignedOut();
    }
  } catch {
    throw new ApiError(0, 'network', 'Could not reach InterviewIQ. Check your connection and try again.');
  }
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => null)) as { error?: { code: string; message: string; details?: { fields?: Record<string, string> } } } | null;
  if (!res.ok || data === null) {
    throw new ApiError(res.status, data?.error?.code ?? 'unknown', data?.error?.message ?? 'The server did not respond as expected. Try again in a moment.', data?.error?.details?.fields);
  }
  return data as T;
}
const get = <T>(p: string) => request<T>('GET', p);
const post = <T>(p: string, b?: unknown) => request<T>('POST', p, b);
const del = (p: string, b?: unknown) => request<void>('DELETE', p, b);

export interface InterviewSetup {
  resumeId: string | null;
  jobDescriptionId: string | null;
  focusInterviewId?: string | null;
  targetRole: string;
  company?: string;
  experienceLevel: string;
  interviewType: string;
  difficulty: string;
  questionCount: number;
  duration: number;
  feedbackMode: string;
}
type One = { interview: Interview };

export const api = {
  meta: () => get<Meta>('/meta'),
  auth: {
    me: () => get<{ user: User }>('/auth/me'),
    register: (b: { name: string; email: string; password: string }) => post<{ user: User }>('/auth/register', b),
    login: (b: { email: string; password: string }) => post<{ user: User }>('/auth/login', b),
    logout: () => post<void>('/auth/logout'),
    forgot: (email: string) => post<{ message: string; devResetLink?: string }>('/auth/forgot-password', { email }),
    reset: (token: string, password: string) => post<{ message: string }>('/auth/reset-password', { token, password }),
    update: (b: Partial<Omit<User, 'id' | 'email' | 'hasPassword'>>) => request<{ user: User }>('PATCH', '/auth/me', b),
    remove: (proof: { password: string } | { email: string }) => del('/auth/me', proof),
  },
  resumes: {
    list: () => get<{ resumes: ResumeSummary[]; limit: number }>('/resumes'),
    get: (id: string) => get<{ resume: Resume }>(`/resumes/${id}`),
    upload: (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return post<{ resume: Resume }>('/resumes/upload', form);
    },
    reanalyze: (id: string) => post<{ resume: Resume }>(`/resumes/${id}/reanalyze`),
    remove: (id: string) => del(`/resumes/${id}`),
    fileUrl: (id: string) => `/api/resumes/${id}/file`,
  },
  jobs: {
    list: (limit = 50) => get<{ jobs: JobSummary[]; total: number }>(`/jobs?limit=${limit}`),
    get: (id: string) => get<{ job: Job }>(`/jobs/${id}`),
    create: (b: object) => post<{ job: Job; analysisError: string | null }>('/jobs', b),
    analyze: (id: string, resumeId: string) => post<{ job: Job }>(`/jobs/${id}/analyze`, { resumeId }),
    remove: (id: string) => del(`/jobs/${id}`),
  },
  interviews: {
    generate: (b: InterviewSetup) => post<One>('/interviews/generate', b),
    start: (interviewId: string) => post<One>('/interviews/start', { interviewId }),
    get: (id: string) => get<One>(`/interviews/${id}`),
    list: (q: Record<string, string>) =>
      get<{ interviews: InterviewSummary[]; total: number; page: number; pages: number; roles: string[] }>(`/interviews?${new URLSearchParams(Object.entries(q).filter(([, v]) => v))}`),
    answer: (id: string, b: Partial<Answer> & { questionId: string }) => post<One>(`/interviews/${id}/answer`, b),
    evaluate: (id: string, questionId: string) => post<One>(`/interviews/${id}/answers/${questionId}/evaluate`),
    next: (id: string) => post<One & { finished: boolean }>(`/interviews/${id}/next-question`),
    complete: (id: string) => post<One>(`/interviews/${id}/complete`),
    finalize: (id: string) => post<One>(`/interviews/${id}/finalize`),
    remove: (id: string) => del(`/interviews/${id}`),
    reportUrl: (id: string) => `/api/interviews/${id}/report.pdf`,
  },
  dashboard: () => get<Dashboard>('/analytics/dashboard'),
  progress: () => get<Progress>('/analytics/progress'),
};

/** Fetches a protected file, refreshing the session if needed, and hands it to the browser. */
export async function openFile(url: string, mode: 'download' | 'open', filename?: string) {
  const path = url.replace(/^\/api/, '');
  // Opened before any await, so popup blockers allow it.
  const tab = mode === 'open' ? window.open('', '_blank') : null;
  try {
    let res = await send(path, { method: 'GET' });
    if (res.status === 401 && (await refreshSession())) res = await send(path, { method: 'GET' });
    if (!res.ok) throw new ApiError(res.status, 'file', 'That file could not be loaded. Try again.');
    const blobUrl = URL.createObjectURL(await res.blob());
    if (tab) tab.location.href = blobUrl;
    else {
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename ?? 'file.pdf';
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  } catch (e) {
    tab?.close();
    throw e instanceof ApiError ? e : new ApiError(0, 'network', 'That file could not be loaded. Check your connection.');
  }
}
export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');
