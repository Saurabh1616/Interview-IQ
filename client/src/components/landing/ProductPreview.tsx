import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ScoreRow, ScoreScale } from '@/components/Score';
import { TrendChart } from '@/components/charts';
import { MatchSummary } from '@/components/MatchSummary';
import { cx, plural } from '@/utils/labels';
import { MATCH, SKILLS, TREND } from './samples';

const Stat = ({ label, value, score }: { label: string; value: string; score?: number }) => (
  <div className="border-l border-line-strong pl-4">
    <div className="text-[0.8125rem] text-mute">{label}</div>
    <div className="nums mt-0.5 text-2xl font-semibold tracking-[-0.03em]">{value}</div>
    {score && <ScoreScale score={score} size="sm" className="mt-2 w-24" />}
  </div>
);
const TABS: { name: string; body: ReactNode }[] = [
  {
    name: 'Dashboard',
    body: (
      <div className="space-y-8">
        <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
          <Stat label="Average score" value="6.0" score={6} />
          <Stat label="Best score" value="7.8" score={7.8} />
          <Stat label="Interviews scored" value="7" />
          <Stat label="Questions practiced" value="35" />
        </div>
        <div className="grid gap-x-12 gap-y-8 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div><h3 className="mb-4 text-base">Score by interview</h3><TrendChart points={TREND} height={210} /></div>
          <div><h3 className="mb-2 text-base">Skills</h3><div className="divide-y divide-line">{SKILLS.map((s) => <ScoreRow key={s.skill} label={s.skill} score={s.average} note={plural(s.count, 'question')} />)}</div></div>
        </div>
      </div>
    ),
  },
  {
    name: 'Job match',
    body: (
      <div>
        <h3 className="mb-7 text-lg">Junior full stack developer <span className="font-normal text-mute">compared with asha-verma.pdf</span></h3>
        <MatchSummary analysis={MATCH} />
      </div>
    ),
  },
  {
    name: 'Practice plan',
    body: (
      <div className="grid gap-x-14 gap-y-8 md:grid-cols-[14rem_minmax(0,1fr)]">
        <div>
          <div className="nums text-[4rem] leading-none font-semibold tracking-[-0.05em]">7.1</div>
          <ScoreScale score={7.1} size="lg" className="mt-4 w-full" />
          <p className="mt-4 text-sm text-mute">You explain decisions well. What is missing is how you checked that they worked.</p>
        </div>
        <ol className="space-y-5">
          {[
            ['Days 1 to 2', 'Write tests for one CampusCart route', 'Pick checkout. Cover the happy path, then the case where stock runs out.'],
            ['Days 3 to 4', 'Add a result to each project story', 'One sentence each: what changed, and how you measured it.'],
            ['Day 6', 'Practice testing questions again', 'Five questions, intermediate. Aim to name what you would not test, and why.'],
          ].map(([when, title, detail]) => (
            <li key={when} className="grid gap-x-6 border-t border-line pt-5 first:border-0 first:pt-0 sm:grid-cols-[6rem_minmax(0,1fr)]">
              <span className="text-sm text-mute">{when}</span>
              <div><h3 className="text-base">{title}</h3><p className="mt-1 text-mute">{detail}</p></div>
            </li>
          ))}
        </ol>
      </div>
    ),
  },
];

export function ProductPreview() {
  const [index, setIndex] = useState(0);
  const id = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const next = (index + step + TABS.length) % TABS.length;
    setIndex(next);
    tabs.current[next]?.focus();
  };
  return (
    <div>
      <div role="tablist" aria-label="Product screens" onKeyDown={onKey} className="flex gap-6 border-b border-line sm:gap-8">
        {TABS.map((t, i) => (
          <button key={t.name} ref={(el) => void (tabs.current[i] = el)} role="tab" id={`${id}-t${i}`} aria-selected={i === index} aria-controls={`${id}-p`} tabIndex={i === index ? 0 : -1} onClick={() => setIndex(i)} className={cx('-mb-px border-b-2 pb-3 text-base font-medium transition-colors', i === index ? 'border-accent text-fg' : 'border-transparent text-mute hover:text-fg')}>
            {t.name}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-p`} aria-labelledby={`${id}-t${index}`} className="pt-9 md:min-h-[25rem]">{TABS[index].body}</div>
      <p className="mt-6 text-[0.8125rem] text-mute">Example data. Yours starts empty and fills in as you practice.</p>
    </div>
  );
}
