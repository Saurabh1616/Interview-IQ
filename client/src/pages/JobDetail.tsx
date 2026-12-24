import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { MatchSummary } from '@/components/MatchSummary';
import { Button, ConfirmDialog, LinkButton, LoadError, PageHeader, Panel, Select } from '@/components/ui';
import { useToast } from '@/context/ToastContext';
import { useResumes, useTitle } from '@/hooks';
import { PageSkeleton } from '@/layouts/AppLayout';
import { linkClass } from '@/layouts/AuthLayout';
import { api } from '@/services/api';
import { LEVEL_LABEL, TYPE_LABEL } from '@/utils/labels';

export default function JobDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const { data, error, refetch } = useQuery({ queryKey: ['job', id], queryFn: () => api.jobs.get(id) });
  const resumes = useResumes().data?.resumes;
  const analyze = useMutation({
    mutationFn: (resumeId: string) => api.jobs.analyze(id, resumeId),
    onSuccess: (r) => {
      queries.setQueryData(['job', id], r);
      void queries.invalidateQueries({ queryKey: ['jobs'] });
    },
    onError: toast.error,
  });
  const remove = useMutation({
    mutationFn: () => api.jobs.remove(id),
    onSuccess: () => {
      void queries.invalidateQueries({ queryKey: ['jobs'] });
      void queries.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Job description deleted.');
      navigate('/jobs', { replace: true });
    },
    onError: toast.error,
  });
  useTitle(data?.job.title ?? 'Job description');
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton />;
  const { job } = data;
  const a = job.analysis;
  const selected = choice ?? (a && resumes?.some((r) => r._id === a.resumeId) ? a.resumeId : (resumes?.[0]?._id ?? ''));
  return (
    <>
      <PageHeader
        title={job.title}
        body={`${job.company ? `${job.company}. ` : ''}${LEVEL_LABEL[job.experienceLevel]}. ${TYPE_LABEL[job.interviewType]} interview.`}
        actions={
          <>
            <LinkButton to={`/interviews/new?job=${job._id}${selected ? `&resume=${selected}` : ''}`}>Practice for this job</LinkButton>
            <Button variant="danger" aria-label="Delete job description" onClick={() => setConfirming(true)}><Trash2 className="size-4" /></Button>
          </>
        }
      />
      <div className="space-y-6">
        <Panel title={a ? `Compared with ${a.resumeName}` : 'Compare with a resume'}>
          {a && <MatchSummary analysis={a} />}
          {resumes?.length ? (
            <div className={`flex flex-wrap items-center gap-3 ${a ? 'mt-7 border-t border-line pt-5' : ''}`}>
              <Select aria-label="Resume" className="w-full sm:w-72" value={selected} onChange={(e) => setChoice(e.target.value)} options={resumes.map((r) => ({ value: r._id, label: r.filename }))} />
              <Button variant={a ? 'secondary' : 'primary'} loading={analyze.isPending} onClick={() => analyze.mutate(selected)}>{a ? 'Compare again' : 'Compare'}</Button>
            </div>
          ) : resumes && !a ? (
            <p className="text-mute"><Link to="/resumes" className={linkClass}>Upload a resume</Link> to see which of these requirements you cover.</p>
          ) : null}
        </Panel>
        {a && (a.topics.length > 0 || a.relevantExperience.length > 0) && (
          <div className="grid gap-6 lg:grid-cols-2">
            {a.topics.length > 0 && <Panel title="Likely to come up"><ul className="divide-y divide-line">{a.topics.map((t) => <li key={t} className="py-2.5 first:pt-0 last:pb-0">{t}</li>)}</ul></Panel>}
            {a.relevantExperience.length > 0 && <Panel title="Experience to bring up"><ul className="divide-y divide-line">{a.relevantExperience.map((t) => <li key={t} className="py-2.5 first:pt-0 last:pb-0">{t.replace(/^[•▪–-]\s*/, '')}</li>)}</ul></Panel>}
          </div>
        )}
        <Panel title="Posting"><p className="max-w-3xl text-[0.9375rem] leading-relaxed break-words whitespace-pre-wrap text-mute">{job.description}</p></Panel>
      </div>
      <ConfirmDialog open={confirming} onClose={() => setConfirming(false)} title="Delete this job description?" body="Interviews you practiced for it stay in your history." action="Delete job description" loading={remove.isPending} onConfirm={() => remove.mutate()} />
    </>
  );
}
