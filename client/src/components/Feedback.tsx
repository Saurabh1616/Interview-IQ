import type { ReactNode } from 'react';
import type { Category, Criterion, Evaluation, StarStatus } from '@/types';
import { CRITERION_LABEL, cx } from '@/utils/labels';
import { ScoreRow, ScoreScale } from './Score';

const CRITERIA = Object.keys(CRITERION_LABEL) as Criterion[];

export function SampleNotice({ children }: { children?: ReactNode }) {
  return (
    <p role="note" className="rounded-lg bg-warn-soft px-4 py-2.5 text-sm text-warn">
      {children ?? 'Sample feedback. No AI key is set up on this server, so this answer has not been read or scored.'}
    </p>
  );
}

function Points({ title, items, tone }: { title: string; items: string[]; tone?: 'good' | 'warn' }) {
  if (!items.length) return null;
  return (
    <div>
      <h4 className={cx('mb-1.5 text-sm font-medium', tone === 'good' ? 'text-good' : tone === 'warn' ? 'text-warn' : 'text-fg')}>{title}</h4>
      <ul className="space-y-1.5 text-[0.9375rem] text-mute">
        {items.map((t, i) => (
          <li key={i} className={cx(items.length > 1 && 'border-l border-line-strong pl-3')}>
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

const STAR_TONE: Record<StarStatus, string> = { clear: 'text-good', partial: 'text-accent-text', missing: 'text-warn' };
const STAR_LABEL: Record<StarStatus, string> = { clear: 'Clear', partial: 'Partly there', missing: 'Missing' };

function Star({ star }: { star: NonNullable<Evaluation['star']> }) {
  return (
    <div>
      <h4 className="mb-3 text-sm font-medium">How your story was built</h4>
      <dl className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
        {(['situation', 'task', 'action', 'result'] as const).map((part) => (
          <div key={part} className="bg-card p-3.5">
            <dt className="flex justify-between text-sm font-medium capitalize">
              {part}
              <span className={cx('font-normal normal-case', STAR_TONE[star[part].status])}>{STAR_LABEL[star[part].status]}</span>
            </dt>
            <dd className="mt-1 text-[0.8125rem] leading-snug text-mute">{star[part].note}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Everything said about one answer, apart from the answer itself. */
export function Feedback({ evaluation: e, animate, showScore = true }: { evaluation: Evaluation; category?: Category; animate?: boolean; showScore?: boolean }) {
  return (
    <div className="space-y-8">
      {e.engine === 'demo' && <SampleNotice />}
      <div className="grid gap-8 md:grid-cols-[15rem_minmax(0,1fr)] md:gap-12">
        <div>
          {showScore && (
            <div className="mb-4">
              <div className="nums text-[2.75rem] leading-none font-semibold tracking-[-0.04em]">{e.score.toFixed(1)}</div>
              <ScoreScale score={e.score} animate={animate} className="mt-3 w-full" />
            </div>
          )}
          <div>
            {CRITERIA.filter((c) => e.criteria[c] !== null).map((c) => (
              <div key={c} className="flex justify-between border-b border-line py-1.5 text-sm last:border-0">
                <span className="text-mute">{CRITERION_LABEL[c]}</span>
                <span className="nums font-medium">{e.criteria[c]}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="grid content-start gap-6 sm:grid-cols-2">
          <Points title="What went well" items={e.wentWell} tone="good" />
          <Points title="What was missing" items={e.missing} tone="warn" />
          <Points title="What to improve" items={e.improve} />
          <Points title="Try this next" items={e.suggestions} />
        </div>
      </div>
      {e.star && <Star star={e.star} />}
      <div className="rounded-lg bg-panel p-5 sm:p-6">
        <h4 className="mb-2 text-sm font-medium text-accent-text">A stronger answer</h4>
        <p className="voice max-w-[68ch] text-[1.125rem] leading-[1.6] whitespace-pre-wrap">{e.strongerAnswer}</p>
      </div>
    </div>
  );
}
export function CriteriaList({ criteria }: { criteria: { criterion: Criterion; average: number | null }[] }) {
  return (
    <div className="divide-y divide-line">
      {criteria.map((c) => (
        <ScoreRow key={c.criterion} label={CRITERION_LABEL[c.criterion]} score={c.average} />
      ))}
    </div>
  );
}
