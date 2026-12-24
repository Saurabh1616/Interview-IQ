import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ExternalLink, Sparkles, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button, ConfirmDialog, LinkButton, LoadError, PageHeader, Tag } from '@/components/ui';
import { useToast } from '@/context/ToastContext';
import { useMeta, useTitle } from '@/hooks';
import { PageSkeleton } from '@/layouts/AppLayout';
import { api, openFile } from '@/services/api';
import { formatDate, formatSize, plural } from '@/utils/labels';
import { DELETE_RESUME_BODY, useDeleteResume } from './Resumes';

function Block({ title, empty, children }: { title: string; empty?: string; children?: ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-3 border-t border-line py-7 md:grid-cols-[11rem_minmax(0,1fr)]">
      <h2 className="text-base">{title}</h2>
      <div className="min-w-0">{empty ? <p className="text-mute">{empty}</p> : children}</div>
    </section>
  );
}
const Entry = ({ title, side, children }: { title: string; side?: string; children?: ReactNode }) => (
  <div className="not-first:mt-6">
    <div className="flex flex-wrap justify-between gap-x-4">
      <h3 className="text-[0.9375rem]">{title}</h3>
      {side && <span className="text-sm text-mute">{side}</span>}
    </div>
    {children}
  </div>
);

export default function ResumeDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const toast = useToast();
  const meta = useMeta();
  const [confirming, setConfirming] = useState(false);
  const { data, error, refetch } = useQuery({ queryKey: ['resume', id], queryFn: () => api.resumes.get(id) });
  const remove = useDeleteResume(() => navigate('/resumes', { replace: true }));
  const reanalyze = useMutation({
    mutationFn: () => api.resumes.reanalyze(id),
    onSuccess: (r) => {
      queries.setQueryData(['resume', id], r);
      void queries.invalidateQueries({ queryKey: ['resumes'] });
      toast.success('Resume read again with AI.');
    },
    onError: toast.error,
  });
  useTitle(data?.resume.filename ?? 'Resume');
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton />;
  const r = data.resume;
  return (
    <>
      <PageHeader
        title={r.filename}
        body={`${r.headline ? `${r.headline}. ` : ''}Uploaded ${formatDate(r.createdAt)}, ${plural(r.pageCount, 'page')}, ${formatSize(r.size)}.`}
        actions={
          <>
            <LinkButton to={`/interviews/new?resume=${r._id}`}>Practice with this resume</LinkButton>
            <Button variant="secondary" onClick={() => openFile(api.resumes.fileUrl(r._id), 'open').catch(toast.error)}><ExternalLink className="size-4" /> Open PDF</Button>
            <Button variant="danger" onClick={() => setConfirming(true)} aria-label="Delete resume"><Trash2 className="size-4" /></Button>
          </>
        }
      />
      {r.analysisSource === 'keywords' && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-lg bg-panel px-5 py-4 text-sm">
          <p className="max-w-2xl text-mute">These details were picked out by matching known skill names and section headings, so some may be missing or misplaced. Interviews always use the full text below.</p>
          {meta?.ai.configured && <Button size="sm" variant="secondary" loading={reanalyze.isPending} onClick={() => reanalyze.mutate()}><Sparkles className="size-4" /> Read with AI</Button>}
        </div>
      )}
      {r.summary && <Block title="Summary"><p className="max-w-2xl">{r.summary}</p></Block>}
      <Block title="Skills" empty={r.skills.length ? undefined : 'No known skill names found.'}>
        <div className="flex flex-wrap gap-1.5">{r.skills.map((s) => <Tag key={s}>{s}</Tag>)}</div>
      </Block>
      <Block title="Experience" empty={r.experience.length ? undefined : 'No experience section found.'}>
        {r.experience.map((e, i) => (
          <Entry key={i} title={[e.title, e.organization].filter(Boolean).join(', ')} side={e.period}>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-mute marker:text-line-strong">{e.highlights.map((h, j) => <li key={j}>{h}</li>)}</ul>
          </Entry>
        ))}
      </Block>
      <Block title="Projects" empty={r.projects.length ? undefined : 'No projects section found.'}>
        {r.projects.map((p, i) => (
          <Entry key={i} title={p.name} side={p.technologies.join(', ')}><p className="mt-1.5 text-mute">{p.description}</p></Entry>
        ))}
      </Block>
      <Block title="Education" empty={r.education.length ? undefined : 'No education section found.'}>
        {r.education.map((e, i) => <Entry key={i} title={[e.degree, e.institution].filter(Boolean).join(', ')} side={e.period} />)}
      </Block>
      <details className="group border-t border-line py-7">
        <summary className="flex list-none items-center gap-2 font-medium"><ChevronDown className="size-4 text-mute transition-transform group-open:rotate-180" /> Extracted text</summary>
        <pre className="mt-4 max-h-[32rem] overflow-auto rounded-lg bg-panel p-5 font-sans text-sm leading-relaxed whitespace-pre-wrap text-mute">{r.extractedText}</pre>
      </details>
      <ConfirmDialog open={confirming} onClose={() => setConfirming(false)} title="Delete this resume?" body={DELETE_RESUME_BODY} action="Delete resume" loading={remove.isPending} onConfirm={() => remove.mutate(r._id)} />
    </>
  );
}
