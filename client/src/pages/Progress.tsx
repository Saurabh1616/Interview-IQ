import { useQuery } from '@tanstack/react-query';
import { ComparisonChart, TrendChart } from '@/components/charts';
import { CriteriaList } from '@/components/Feedback';
import { ScoreRow, ScoreScale } from '@/components/Score';
import { EmptyState, LinkButton, LoadError, PageHeader, Panel } from '@/components/ui';
import { useTitle } from '@/hooks';
import { PageSkeleton } from '@/layouts/AppLayout';
import { api } from '@/services/api';
import type { Progress as ProgressData } from '@/types';
import { CATEGORY_LABEL, TYPE_LABEL, cx, plural, signed } from '@/utils/labels';

function insights(d: ProgressData): { title: string; body: string }[] {
  const out: { title: string; body: string }[] = [];
  const { strongestCategory: s, needsWork, mostImproved } = d.insights;
  if (d.change !== null) {
    const steady = Math.abs(d.change) < 0.3;
    out.push({
      title: steady ? 'Holding steady' : d.change > 0 ? `Up ${d.change.toFixed(1)} points` : `Down ${Math.abs(d.change).toFixed(1)} points`,
      body: `Comparing the later half of your ${d.count} interviews with the earlier half.${!steady && d.change < 0 ? ' Harder interviews can lower scores too.' : ''}`,
    });
  }
  if (s) out.push({ title: `Strongest in ${CATEGORY_LABEL[s.category] === 'HR' ? 'HR' : CATEGORY_LABEL[s.category].toLowerCase()}`, body: `Averaging ${s.average.toFixed(1)} over ${s.count} questions, your best category.` });
  if (needsWork.length) out.push({ title: `Work on ${needsWork[0].skill}`, body: `Averaging ${needsWork[0].average.toFixed(1)} over ${needsWork[0].count} questions.${needsWork.length > 1 ? ` Then ${needsWork.slice(1).map((n) => n.skill).join(' and ')}.` : ''}` });
  if (mostImproved) out.push({ title: `${mostImproved.skill} is improving`, body: `Up ${mostImproved.change!.toFixed(1)} points between your earlier and later answers.` });
  return out;
}

export default function Progress() {
  useTitle('Progress');
  const { data, error, refetch } = useQuery({ queryKey: ['progress'], queryFn: api.progress });
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton />;
  if (data.count < 2) {
    return (
      <>
        <PageHeader title="Progress" />
        <EmptyState
          title={data.count ? 'One more interview to go' : 'Progress needs two interviews'}
          body={data.count ? 'You have one scored interview. A second gives you something to compare it with.' : 'Finish two scored interviews and this page will show how your scores move, by type and by skill. Demo interviews do not count.'}
          action={<LinkButton to="/interviews/new">Set up interview</LinkButton>}
        >
          <div aria-hidden className="flex h-28 items-end gap-2.5">
            {[0, 1].map((n) => <div key={n} className={cx('h-full w-10 rounded-md border', n < data.count ? 'border-accent bg-accent-soft' : 'border-dashed border-line-strong')} />)}
          </div>
        </EmptyState>
      </>
    );
  }
  const notes = insights(data);
  const both = data.technicalAverage !== null && data.behavioralAverage !== null;
  const last = data.trend.slice(-5).reverse();
  return (
    <>
      <PageHeader title="Progress" body={`From your ${data.count} scored interviews.`} />
      {notes.length > 0 && (
        <section aria-label="Insights" className="mb-9 grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
          {notes.map((n) => <div key={n.title} className="border-l border-line-strong pl-4"><h2 className="text-base">{n.title}</h2><p className="mt-1 text-sm text-mute">{n.body}</p></div>)}
        </section>
      )}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Panel title="Score by interview" className="lg:col-span-2"><TrendChart points={data.trend} height={260} /></Panel>
        <Panel title="Technical and behavioral" note={both ? `Averages ${data.technicalAverage!.toFixed(1)} and ${data.behavioralAverage!.toFixed(1)}` : undefined}>
          {both ? <ComparisonChart points={data.comparison} height={220} /> : <p className="text-mute">So far you have only practiced {data.technicalAverage !== null ? 'technical and design' : 'behavioral and HR'} questions. Run a mixed interview to compare the two.</p>}
        </Panel>
        <Panel title="By interview type">
          <div className="-my-2 divide-y divide-line">{data.byType.map((t) => <ScoreRow key={t.type} label={TYPE_LABEL[t.type]} score={t.average} note={plural(t.count, 'interview')} />)}</div>
        </Panel>
        <Panel title="By skill" note="Change needs four or more questions">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-mute"><tr><th className="pb-2 font-normal">Skill</th><th className="pb-2 font-normal">Average</th><th className="nums pb-2 text-right font-normal">Asked</th><th className="pb-2 text-right font-normal">Change</th></tr></thead>
              <tbody>
                {data.skills.slice(0, 12).map((s) => (
                  <tr key={s.skill} className="border-t border-line">
                    <td className="max-w-40 truncate py-2.5 pr-3">{s.skill}</td>
                    <td className="py-2.5 pr-3"><span className="flex items-center gap-2.5"><ScoreScale score={s.average} size="sm" className="hidden w-20 sm:flex" /><span className="nums font-medium">{s.average.toFixed(1)}</span></span></td>
                    <td className="nums py-2.5 text-right text-mute">{s.count}</td>
                    <td className={cx('nums py-2.5 text-right', s.change === null ? 'text-mute' : s.change > 0 ? 'text-good' : s.change < 0 ? 'text-warn' : '')}>{s.change === null ? 'Too few' : signed(s.change)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <div className="space-y-6">
          <Panel title="How you answer"><CriteriaList criteria={data.criteria} /></Panel>
          <Panel title="Last five interviews"><div className="-my-2 divide-y divide-line">{last.map((t) => <ScoreRow key={t.id} label={t.role} note={TYPE_LABEL[t.type]} score={t.score} />)}</div></Panel>
        </div>
      </div>
    </>
  );
}
