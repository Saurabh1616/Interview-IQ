import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Download, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { AnnotatedAnswer } from '@/components/AnnotatedAnswer';
import { CriteriaList, Feedback, SampleNotice } from '@/components/Feedback';
import { ScoreRow, ScoreScale } from '@/components/Score';
import { Button, ConfirmDialog, LinkButton, LoadError, PageHeader, Panel, Tag } from '@/components/ui';
import { useToast } from '@/context/ToastContext';
import { useTitle } from '@/hooks';
import { PageSkeleton } from '@/layouts/AppLayout';
import { api, openFile } from '@/services/api';
import type { Criterion, Interview } from '@/types';
import { CATEGORY_LABEL, CRITERION_LABEL, DIFFICULTY_LABEL, TYPE_LABEL, cx, formatClock, formatDate, plural } from '@/utils/labels';

const average = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

export function useDeleteInterview(onDone?: () => void) {
  const queries = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: api.interviews.remove,
    onSuccess: () => {
      for (const k of ['interviews', 'dashboard', 'progress']) void queries.invalidateQueries({ queryKey: [k] });
      toast.success('Interview deleted.');
      onDone?.();
    },
    onError: toast.error,
  });
}
const jump = (id: string) => {
  const el = document.getElementById(`q-${id}`) as HTMLDetailsElement | null;
  if (!el) return;
  el.open = true;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.querySelector('summary')?.focus({ preventScroll: true });
};

const List = ({ title, items, tone }: { title: string; items: string[]; tone: string }) =>
  items.length ? (
    <div>
      <h3 className={cx('mb-2 text-sm', tone)}>{title}</h3>
      <ul className="space-y-2">{items.map((t) => <li key={t} className="border-l border-line-strong pl-3 text-mute">{t}</li>)}</ul>
    </div>
  ) : null;

export default function Results() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const { data, error, refetch } = useQuery({ queryKey: ['interview', id], queryFn: () => api.interviews.get(id) });
  const remove = useDeleteInterview(() => navigate('/interviews', { replace: true }));
  const finalize = useMutation({
    mutationFn: () => api.interviews.finalize(id),
    onSuccess: (r) => {
      queries.setQueryData(['interview', id], r);
      for (const k of ['interviews', 'dashboard', 'progress']) void queries.invalidateQueries({ queryKey: [k] });
    },
    onError: (e) => {
      toast.error(e);
      void refetch();
    },
  });
  const download = useMutation({ mutationFn: (i: Interview) => openFile(api.interviews.reportUrl(i._id), 'download', `interviewiq-${i.targetRole.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`), onError: toast.error });
  useTitle(data ? `${data.interview.targetRole} results` : 'Results');
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton />;
  const i = data.interview;
  if (i.status !== 'completed') return <Navigate to={`/interviews/${id}/live`} replace />;

  const rows = i.questions.map((q) => ({ q, a: i.answers.find((x) => x.questionId === q._id), e: i.evaluations.find((x) => x.questionId === q._id) }));
  const scored = rows.filter((r) => r.e).sort((x, y) => y.e!.score - x.e!.score);
  const best = scored[0];
  const worst = scored.length > 1 ? scored.at(-1) : undefined;
  const answered = rows.filter((r) => r.a && !r.a.skipped);
  const criteria = (Object.keys(CRITERION_LABEL) as Criterion[]).map((c) => ({ criterion: c, average: average(scored.map((r) => r.e!.criteria[c]).filter((n): n is number => n !== null)) }));
  const seconds = answered.reduce((n, r) => n + (r.a?.seconds ?? 0), 0);

  return (
    <>
      <PageHeader
        title={i.targetRole}
        body={`${i.company ? `${i.company}. ` : ''}${TYPE_LABEL[i.interviewType]} interview, ${DIFFICULTY_LABEL[i.difficulty].toLowerCase()}, ${formatDate(i.completedAt ?? i.createdAt)}.`}
        actions={
          <>
            {scored.length > 0 && !i.demo && <LinkButton to={`/interviews/new?focus=${i._id}`}>Practice weak areas</LinkButton>}
            <Button variant="secondary" loading={download.isPending} onClick={() => download.mutate(i)}><Download className="size-4" /> Export PDF</Button>
            <Button variant="danger" aria-label="Delete interview" onClick={() => setConfirming(true)}><Trash2 className="size-4" /></Button>
          </>
        }
      />
      {i.demo && <div className="mb-8"><SampleNotice>Demo interview. The scores and feedback below are samples that show the layout. They are not based on your answers and do not count toward your progress.</SampleNotice></div>}
      {(i.unscored.length > 0 || (!i.report && scored.length > 0)) && (
        <div className="mb-8 flex flex-wrap items-center gap-4 rounded-lg bg-warn-soft px-5 py-4 text-sm">
          <p className="flex-1 basis-64">{i.unscored.length ? `${plural(i.unscored.length, 'answer has', 'answers have')} not been scored, because the AI was unavailable.` : 'The written report is missing, because the AI was unavailable.'} Your answers are saved.</p>
          <Button size="sm" variant="secondary" loading={finalize.isPending} onClick={() => finalize.mutate()}>{i.unscored.length ? 'Score them now' : 'Write the report'}</Button>
        </div>
      )}

      <section aria-label="Overall" className="grid gap-x-14 gap-y-8 border-b border-line pb-10 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <div>
          {i.overallScore !== null ? (
            <>
              <div className="nums text-[5rem] leading-[0.9] font-semibold tracking-[-0.055em]">{i.overallScore.toFixed(1)}</div>
              <ScoreScale score={i.overallScore} size="lg" animate className="mt-5 w-full" />
              <p className="mt-3 text-sm text-mute">{i.demo ? 'Sample score out of 10' : `Average answer score, out of 10, across ${plural(scored.length, 'answer')}`}</p>
            </>
          ) : <p className="text-2xl font-semibold">Not scored</p>}
          <p className="mt-4 text-sm text-mute">{answered.length} of {i.questionCount} questions answered{seconds >= 60 ? `, ${formatClock(seconds)} spent answering` : ''}.</p>
        </div>
        <div>
          {i.report ? <p className="max-w-[65ch] text-[1.1875rem] leading-relaxed">{i.report.summary}</p> : !answered.length ? <p className="max-w-lg text-mute">You ended this interview without answering a question, so there is nothing to score.</p> : null}
          {i.report && (
            <div className="mt-8 grid gap-8 sm:grid-cols-2">
              <List title="Strengths" items={i.report.strengths} tone="text-good" />
              <List title="To work on" items={i.report.weaknesses} tone="text-warn" />
            </div>
          )}
        </div>
      </section>

      {scored.length > 0 && (
        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {best && worst && !i.demo && (
            <Panel className="lg:col-span-2">
              <div className="grid gap-8 md:grid-cols-2">
                {[{ r: best, title: 'Strongest answer' }, { r: worst, title: 'Weakest answer' }].map(({ r, title }) => (
                  <div key={title}>
                    <div className="flex items-center justify-between gap-4"><h2 className="text-base">{title}</h2><span className="flex items-center gap-3"><ScoreScale score={r.e!.score} size="sm" className="w-20" /><span className="nums font-medium">{r.e!.score.toFixed(1)}</span></span></div>
                    <p className="voice mt-3 text-[1.125rem] leading-snug">{r.q.text}</p>
                    <p className="mt-2 text-sm text-mute">{title === 'Strongest answer' ? r.e!.wentWell[0] : r.e!.missing[0]}</p>
                    <button onClick={() => jump(r.q._id)} className="mt-3 text-sm font-medium text-accent-text underline-offset-4 hover:underline">Read the answer</button>
                  </div>
                ))}
              </div>
            </Panel>
          )}
          <Panel title="How you answered"><CriteriaList criteria={criteria} /></Panel>
          <Panel title="Skills tested"><div className="-my-2 divide-y divide-line">{scored.map((r) => <ScoreRow key={r.q._id} label={r.q.skill} note={CATEGORY_LABEL[r.q.category]} score={r.e!.score} />)}</div></Panel>
          {i.report && (
            <Panel title="Practice plan" className="lg:col-span-2">
              <div className="grid gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <ol className="space-y-5">
                  {i.report.plan.map((p) => (
                    <li key={p.title} className="grid gap-x-6 sm:grid-cols-[6rem_minmax(0,1fr)]">
                      <span className="text-sm text-mute">{p.when}</span>
                      <div><h3 className="text-[0.9375rem]">{p.title}</h3><p className="mt-0.5 text-mute">{p.detail}</p></div>
                    </li>
                  ))}
                </ol>
                <div className="space-y-6">
                  {i.report.missingSkills.length > 0 && <div><h3 className="mb-2.5 text-sm">Not shown in your answers</h3><div className="flex flex-wrap gap-1.5">{i.report.missingSkills.map((s) => <Tag key={s} tone="warn">{s}</Tag>)}</div></div>}
                  {i.report.topics.length > 0 && <div><h3 className="mb-2 text-sm">Topics to study</h3><ul className="space-y-1.5 text-mute">{i.report.topics.map((t) => <li key={t}>{t}</li>)}</ul></div>}
                </div>
              </div>
            </Panel>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-4 text-xl">Question by question</h2>
          {rows.map(({ q, a, e }, n) => (
            <details key={q._id} id={`q-${q._id}`} className="group scroll-mt-20 border-t border-line last:border-b lg:scroll-mt-4">
              <summary className="flex list-none items-start gap-4 py-5">
                <span className="nums w-5 pt-1 text-sm text-mute">{n + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="voice block max-w-[60ch] text-[1.25rem] leading-snug">{q.text}</span>
                  <span className="mt-1.5 block text-[0.8125rem] text-mute">{q.skill}{q.basis && `. Asked because of: ${q.basis}`}</span>
                </span>
                {e ? <span className="flex items-center gap-3 pt-1"><ScoreScale score={e.score} size="sm" className="hidden w-24 sm:flex" /><span className="nums w-7 text-right font-medium">{e.score.toFixed(1)}</span></span> : <span className="pt-1 text-sm text-mute">{a && !a.skipped ? 'Not scored' : 'Skipped'}</span>}
                <ChevronDown className="mt-1.5 size-4 shrink-0 text-mute transition-transform group-open:rotate-180" />
              </summary>
              <div className="space-y-9 pt-2 pb-10 sm:pl-9">
                {a && !a.skipped ? <AnnotatedAnswer text={a.text} annotations={e?.annotations ?? []} /> : <p className="text-mute">You did not answer this question.</p>}
                {e && <Feedback evaluation={e} showScore={false} />}
              </div>
            </details>
          ))}
        </section>
      )}
      <ConfirmDialog open={confirming} onClose={() => setConfirming(false)} title="Delete this interview?" body="Its answers, feedback and scores are removed for good, and your progress is recalculated without it." action="Delete interview" loading={remove.isPending} onConfirm={() => remove.mutate(i._id)} />
    </>
  );
}
