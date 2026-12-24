import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { InterviewRow } from '@/components/InterviewList';
import { ScoreRow, ScoreScale } from '@/components/Score';
import { TrendChart } from '@/components/charts';
import { CriteriaList } from '@/components/Feedback';
import { LinkButton, LoadError, PageHeader, Panel } from '@/components/ui';
import { useUser } from '@/context/AuthContext';
import { useTitle } from '@/hooks';
import { PageSkeleton } from '@/layouts/AppLayout';
import { linkClass } from '@/layouts/AuthLayout';
import { api } from '@/services/api';
import type { NextAction } from '@/types';
import { plural, signed } from '@/utils/labels';

function describe(a: NextAction): { title: string; body: string; cta: string; to: string } {
  switch (a.kind) {
    case 'resume_interview':
      return { title: 'You have an interview in progress', body: `Your ${a.role} interview is waiting at the question where you stopped.`, cta: 'Continue interview', to: `/interviews/${a.interviewId}/live` };
    case 'upload_resume':
      return { title: 'Add your resume', body: 'Questions are written from it: your projects, your tools, your jobs. Without it, they stay general.', cta: 'Upload resume', to: '/resumes' };
    case 'add_job':
      return { title: 'Add a job you want', body: 'Paste the posting to see what your resume already covers, what is missing, and what you are likely to be asked.', cta: 'Add job description', to: '/jobs/new' };
    case 'first_interview':
      return { title: 'Run your first interview', body: 'Your resume and job are in place. Five questions take about 15 minutes.', cta: 'Set up interview', to: '/interviews/new' };
    case 'practice_skill':
      return { title: `Work on ${a.skill}`, body: `It is your lowest-scoring skill, averaging ${a.average.toFixed(1)}. A short interview can concentrate on it.`, cta: 'Practice this', to: `/interviews/new?focus=${a.interviewId}` };
    case 'raise_difficulty':
      return { title: 'Try something harder', body: 'No skill averages below 7. Raise the difficulty, or switch to an interview type you have not tried.', cta: 'Set up interview', to: '/interviews/new' };
  }
}

export default function Dashboard() {
  useTitle('Dashboard');
  const user = useUser();
  const { data, error, refetch } = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard });
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton />;

  const next = describe(data.nextAction);
  const { totals } = data;
  const hasScores = totals.interviews > 0;
  const stats = [
    { label: 'Average score', value: totals.averageScore?.toFixed(1), scale: totals.averageScore },
    { label: 'Best score', value: totals.bestScore?.toFixed(1), scale: totals.bestScore },
    { label: 'Interviews scored', value: String(totals.interviews) },
    { label: 'Questions practiced', value: String(totals.questionsPracticed) },
  ];

  return (
    <>
      <PageHeader title={hasScores ? `Welcome back, ${user.name.split(' ')[0]}` : `Welcome, ${user.name.split(' ')[0]}`} body={user.targetRole ? `Preparing for ${user.targetRole}` : <>Preparing for something specific? <Link to="/settings" className={linkClass}>Set your target role</Link></>} />

      <section aria-label="Next step" className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5 rounded-xl border border-accent bg-accent-soft px-6 py-5">
        <div className="max-w-xl">
          <h2 className="text-lg">{next.title}</h2>
          <p className="mt-1 text-mute">{next.body}</p>
        </div>
        <LinkButton to={next.to}>{next.cta}</LinkButton>
      </section>

      {hasScores ? (
        <>
          <dl className="mt-9 mb-9 grid grid-cols-2 gap-y-7 md:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="border-l border-line-strong pl-4 sm:pl-5">
                <dt className="text-sm text-mute">{s.label}</dt>
                <dd className="nums mt-1 text-[2rem] leading-none font-semibold tracking-[-0.035em]">{s.value ?? 'None'}</dd>
                {s.scale != null && <ScoreScale score={s.scale} size="sm" className="mt-3 w-28 max-w-full" />}
              </div>
            ))}
          </dl>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
            <Panel title="Score by interview" note={data.change === null ? undefined : Math.abs(data.change) < 0.3 ? 'Holding steady' : `${signed(data.change)} between your earlier and later interviews`}>
              {data.trend.length >= 2 ? <TrendChart points={data.trend} height={250} /> : <p className="py-10 text-mute">One interview so far. The chart starts with your second.</p>}
            </Panel>
            <Panel title="Skills" note={<Link to="/progress" className={linkClass}>See all</Link>}>
              <div className="-my-2 divide-y divide-line">
                {data.skills.map((s) => <ScoreRow key={s.skill} label={s.skill} score={s.average} note={plural(s.count, 'question')} />)}
              </div>
            </Panel>
            <Panel title="Recent interviews" note={<Link to="/interviews" className={linkClass}>See all</Link>}>
              <ul className="-mx-2 -my-2">{data.recent.map((i) => <InterviewRow key={i._id} interview={i} />)}</ul>
            </Panel>
            <Panel title="How you answer"><CriteriaList criteria={data.criteria} /></Panel>
          </div>
        </>
      ) : (
        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
          <section>
            {data.recent.length > 0 ? (
              <Panel title="Your interviews"><ul className="-mx-2 -my-2">{data.recent.map((i) => <InterviewRow key={i._id} interview={i} />)}</ul></Panel>
            ) : (
              <>
                <h2 className="text-lg">Nothing to measure yet</h2>
                <p className="mt-2 max-w-lg text-mute">Scores, skills and trends appear here after your first finished interview. They only ever come from your own answers.</p>
              </>
            )}
            {data.demoInterviews > 0 && <p className="mt-4 text-sm text-mute">Demo interviews use sample feedback, so they do not count toward your scores.</p>}
          </section>
          <section>
            <h2 className="mb-3 text-base">How scores read</h2>
            {[[3, 'Misses the question'], [6, 'Solid, with gaps'], [9, 'Would pass a real interview']].map(([n, t]) => (
              <div key={t} className="flex items-center gap-4 border-t border-line py-3">
                <ScoreScale score={n as number} size="sm" className="w-24" />
                <span className="text-sm text-mute">{t}</span>
              </div>
            ))}
          </section>
        </div>
      )}
    </>
  );
}
