import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { FormError } from '@/components/FormError';
import { Button, Choices, Field, Input, LoadError, PageHeader, Select } from '@/components/ui';
import { useUser } from '@/context/AuthContext';
import { useJobs, useMeta, useResumes, useTitle } from '@/hooks';
import { PageSkeleton } from '@/layouts/AppLayout';
import { linkClass } from '@/layouts/AuthLayout';
import { ApiError, api } from '@/services/api';
import type { Difficulty, ExperienceLevel, Interview, InterviewType, JobSummary, ResumeSummary } from '@/types';
import { LEVEL_LABEL, options } from '@/utils/labels';

const TYPES: { value: InterviewType; label: string; note: string }[] = [
  { value: 'technical', label: 'Technical', note: 'Code, tools, trade-offs' },
  { value: 'behavioral', label: 'Behavioral', note: 'Stories, scored with STAR' },
  { value: 'system_design', label: 'System design', note: 'Architecture and scale' },
  { value: 'hr', label: 'HR', note: 'Motivation and fit' },
  { value: 'mixed', label: 'Mixed', note: 'All of the above' },
];
const DIFFICULTIES: { value: Difficulty; label: string }[] = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];

export default function InterviewSetup() {
  useTitle('New interview');
  const [params] = useSearchParams();
  const focusId = params.get('focus');
  const resumes = useResumes();
  const jobs = useJobs();
  const focus = useQuery({ queryKey: ['interview', focusId], queryFn: () => api.interviews.get(focusId!), enabled: Boolean(focusId) });
  const failed = [resumes, jobs, focus].find((q) => q.error);
  if (failed) return <LoadError error={failed.error} onRetry={failed.refetch} />;
  if (!resumes.data || !jobs.data || (focusId && !focus.data)) return <PageSkeleton />;
  return <SetupForm key={params.toString()} resumes={resumes.data.resumes} jobs={jobs.data.jobs} focus={focus.data?.interview ?? null} params={params} />;
}

function SetupForm({ resumes, jobs, focus, params }: { resumes: ResumeSummary[]; jobs: JobSummary[]; focus: Interview | null; params: URLSearchParams }) {
  const user = useUser();
  const meta = useMeta();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const known = (list: { _id: string }[], id: string | null | undefined) => (id && list.some((x) => x._id === id) ? id : undefined);
  const [form, setForm] = useState(() => {
    const jobId = known(jobs, params.get('job') ?? focus?.jobDescriptionId) ?? '';
    const job = jobs.find((j) => j._id === jobId);
    return {
      resumeId: known(resumes, params.get('resume') ?? focus?.resumeId ?? job?.analysis?.resumeId) ?? resumes[0]?._id ?? '',
      jobDescriptionId: jobId,
      targetRole: focus?.targetRole ?? job?.title ?? user.targetRole,
      experienceLevel: (focus?.experienceLevel ?? job?.experienceLevel ?? user.experienceLevel) || ('entry' as ExperienceLevel),
      interviewType: (focus?.interviewType ?? job?.interviewType ?? user.interviewType) || ('technical' as InterviewType),
      difficulty: focus?.difficulty ?? ('intermediate' as Difficulty),
      questionCount: 5,
      duration: 20,
      feedbackMode: 'immediate',
    };
  });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  const generate = useMutation({
    mutationFn: () => api.interviews.generate({ ...form, focusInterviewId: focus?._id ?? null }),
    onSuccess: (r) => {
      queries.setQueryData(['interview', r.interview._id], r);
      void queries.invalidateQueries({ queryKey: ['interviews'] });
      void queries.invalidateQueries({ queryKey: ['dashboard'] });
      navigate(`/interviews/${r.interview._id}/live`);
    },
  });
  const pickJob = (id: string) => {
    const job = jobs.find((j) => j._id === id);
    setForm((f) => ({ ...f, jobDescriptionId: id, ...(job && { targetRole: job.title, experienceLevel: job.experienceLevel, interviewType: job.interviewType }) }));
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!generate.isPending) generate.mutate();
  };
  const fieldError = generate.error instanceof ApiError ? generate.error.fields.targetRole : undefined;

  return (
    <>
      <PageHeader title={focus ? 'Practice your weak areas' : 'New interview'} body={focus ? `Questions will concentrate on what scored lowest in your ${focus.targetRole} interview.` : undefined} />
      <form onSubmit={submit} className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="space-y-8">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Resume" hint={resumes.length ? undefined : <><Link to="/resumes" className={linkClass}>Upload a resume</Link> for questions about your own work.</>}>
              {(p) => <Select {...p} value={form.resumeId} disabled={!resumes.length} onChange={(e) => set('resumeId', e.target.value)} placeholder="No resume" options={resumes.map((r) => ({ value: r._id, label: r.filename }))} />}
            </Field>
            <Field label="Job description" hint={jobs.length ? undefined : <><Link to="/jobs/new" className={linkClass}>Add a posting</Link> for questions about that job.</>}>
              {(p) => <Select {...p} value={form.jobDescriptionId} disabled={!jobs.length} onChange={(e) => pickJob(e.target.value)} placeholder="No job description" options={jobs.map((j) => ({ value: j._id, label: j.company ? `${j.title}, ${j.company}` : j.title }))} />}
            </Field>
            <Field label="Role" error={fieldError}>{(p) => <Input {...p} required minLength={2} maxLength={140} value={form.targetRole} placeholder="Junior data analyst" onChange={(e) => set('targetRole', e.target.value)} />}</Field>
            <Field label="Experience level">{(p) => <Select {...p} value={form.experienceLevel} onChange={(e) => set('experienceLevel', e.target.value as ExperienceLevel)} options={options(LEVEL_LABEL)} />}</Field>
          </div>
          <Choices legend="Interview type" columns="grid-cols-2 sm:grid-cols-3 xl:grid-cols-5" options={TYPES} value={form.interviewType} onChange={(v) => set('interviewType', v)} />
          <Choices legend="Starting difficulty" options={DIFFICULTIES} value={form.difficulty} onChange={(v) => set('difficulty', v)} />
          <div className="grid gap-8 sm:grid-cols-2">
            <Choices legend="Questions" options={[5, 6, 8].map((n) => ({ value: n, label: String(n) }))} value={form.questionCount} onChange={(v) => set('questionCount', v)} />
            <Choices legend="Minutes" columns="grid-cols-4" options={[10, 20, 30, 45].map((n) => ({ value: n, label: String(n) }))} value={form.duration} onChange={(v) => set('duration', v)} />
          </div>
          <Choices legend="Feedback" columns="grid-cols-1 sm:grid-cols-2" options={[{ value: 'immediate', label: 'After each answer', note: 'Learn as you go' }, { value: 'end', label: 'At the end', note: 'Closer to a real interview' }]} value={form.feedbackMode} onChange={(v) => set('feedbackMode', v)} />
        </div>
        <aside className="rounded-xl border border-line bg-card p-6 lg:sticky lg:top-8">
          <h2 className="text-base">What to expect</h2>
          <ul className="mt-3 space-y-2.5 text-[0.9375rem] text-mute">
            <li>{form.questionCount} questions, one at a time, in {form.duration} minutes.</li>
            <li>{form.resumeId ? 'Questions draw on your resume.' : 'Questions stay general, because no resume is selected.'}</li>
            {meta?.ai.configured && <li>Each question adapts to your last answer, and may follow up on it.</li>}
            <li>Type your answers, or speak them if your browser supports it.</li>
          </ul>
          <div className="mt-6 space-y-3">
            <FormError message={generate.error && !fieldError ? generate.error.message : undefined} />
            <Button type="submit" size="lg" className="w-full" disabled={generate.isPending}>
              {generate.isPending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
              {generate.isPending ? 'Writing your questions' : 'Prepare interview'}
            </Button>
            <p aria-live="polite" className="text-center text-[0.8125rem] text-mute">{generate.isPending ? 'This usually takes under 30 seconds.' : 'The timer starts on the next screen, when you do.'}</p>
          </div>
        </aside>
      </form>
    </>
  );
}
