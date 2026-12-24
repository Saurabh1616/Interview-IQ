import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileUp, LoaderCircle, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ConfirmDialog, LoadError, PageHeader, Skeleton, Tag } from '@/components/ui';
import { useToast } from '@/context/ToastContext';
import { useResumes, useTitle } from '@/hooks';
import { api } from '@/services/api';
import type { ResumeSummary } from '@/types';
import { cx, formatDate, formatSize, plural } from '@/utils/labels';

const MAX = 4 * 1024 * 1024;
export const checkPdf = (f: File) => (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name) ? 'Only PDF files are accepted.' : f.size > MAX ? `That file is ${formatSize(f.size)}. The limit is 4 MB.` : null);

function UploadArea({ full }: { full: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const queries = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const upload = useMutation({
    mutationFn: api.resumes.upload,
    onSuccess: ({ resume }) => {
      queries.setQueryData(['resume', resume._id], { resume });
      void queries.invalidateQueries({ queryKey: ['resumes'] });
      void queries.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Resume uploaded.');
      navigate(`/resumes/${resume._id}`);
    },
    onError: (e) => setProblem(e.message),
  });
  const take = (file?: File) => {
    if (!file || upload.isPending) return;
    const issue = checkPdf(file);
    setProblem(issue);
    if (!issue) upload.mutate(file);
  };
  if (full) return <p className="rounded-xl border border-line-strong px-6 py-5 text-mute">You have reached the limit of 10 resumes. Delete one to add another.</p>;
  return (
    <div>
      <button
        type="button"
        disabled={upload.isPending}
        onClick={() => input.current?.click()}
        onDragOver={(e) => (e.preventDefault(), setOver(true))}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files[0]);
        }}
        className={cx('flex w-full flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border border-dashed px-6 py-8 text-left transition-colors', over ? 'border-accent bg-accent-soft' : 'border-line-strong hover:bg-card')}
      >
        <span className="grid size-11 place-items-center rounded-lg bg-accent-soft text-accent-text">
          {upload.isPending ? <LoaderCircle className="size-5 animate-spin" /> : <FileUp className="size-5" />}
        </span>
        <span aria-live="polite">
          <span className="block font-medium">{upload.isPending ? `Reading ${upload.variables?.name}` : over ? 'Drop to upload' : 'Choose a PDF, or drop it here'}</span>
          <span className="block text-sm text-mute">{upload.isPending ? 'Finding your skills, work and projects. This can take 20 seconds.' : 'Up to 4 MB and 12 pages. Text must be selectable, not a scan.'}</span>
        </span>
      </button>
      <input ref={input} type="file" accept="application/pdf,.pdf" className="sr-only" tabIndex={-1} aria-label="Resume PDF" onChange={(e) => (take(e.target.files?.[0]), (e.target.value = ''))} />
      {problem && <p role="alert" className="mt-3 text-sm text-bad">{problem}</p>}
    </div>
  );
}

export function useDeleteResume(onDone?: () => void) {
  const queries = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: api.resumes.remove,
    onSuccess: () => {
      void queries.invalidateQueries({ queryKey: ['resumes'] });
      void queries.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Resume deleted.');
      onDone?.();
    },
    onError: toast.error,
  });
}
export const DELETE_RESUME_BODY = 'This removes the file and everything extracted from it. Past interviews stay in your history.';

export default function Resumes() {
  useTitle('Resumes');
  const { data, error, refetch } = useResumes();
  const [target, setTarget] = useState<ResumeSummary | null>(null);
  const remove = useDeleteResume(() => setTarget(null));
  return (
    <>
      <PageHeader title="Resumes" body="Keep one for each kind of role. You choose which to use when you set up an interview." />
      {error ? <LoadError error={error} onRetry={refetch} /> : <UploadArea full={(data?.resumes.length ?? 0) >= (data?.limit ?? 10)} />}
      <div className="mt-8">
        {!data && !error && <Skeleton className="h-20" />}
        <ul>
          {data?.resumes.map((r) => (
            <li key={r._id} className="relative flex items-start gap-4 border-t border-line px-2 py-5 hover:bg-[color-mix(in_srgb,var(--fg)_3%,transparent)]">
              <div className="min-w-0 flex-1">
                <Link to={`/resumes/${r._id}`} className="block truncate font-medium after:absolute after:inset-0">{r.filename}</Link>
                <p className="mt-0.5 text-[0.8125rem] text-mute">Uploaded {formatDate(r.createdAt)}, {plural(r.pageCount, 'page')}. {r.analysisSource === 'ai' ? 'Read by AI.' : 'Read by keyword match.'}</p>
                {r.skills.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {r.skills.slice(0, 8).map((s) => <Tag key={s}>{s}</Tag>)}
                    {r.skills.length > 8 && <span className="px-1 text-[0.8125rem] text-mute">and {r.skills.length - 8} more</span>}
                  </div>
                )}
              </div>
              <button onClick={() => setTarget(r)} aria-label={`Delete ${r.filename}`} className="relative z-10 rounded-md p-2 text-mute hover:bg-bad-soft hover:text-bad"><Trash2 className="size-4" /></button>
            </li>
          ))}
        </ul>
      </div>
      <ConfirmDialog open={target !== null} onClose={() => setTarget(null)} title="Delete this resume?" body={DELETE_RESUME_BODY} action="Delete resume" loading={remove.isPending} onConfirm={() => target && remove.mutate(target._id)} />
    </>
  );
}
