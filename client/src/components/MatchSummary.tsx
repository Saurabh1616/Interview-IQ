import type { JobAnalysis } from '@/types';
import { Tag } from './ui';

export function MatchSummary({ analysis: a }: { analysis: JobAnalysis }) {
  const total = a.matchingSkills.length + a.missingSkills.length;
  return (
    <div className="grid gap-x-12 gap-y-8 md:grid-cols-[13rem_minmax(0,1fr)]">
      <div>
        <div className="nums text-[3.25rem] leading-none font-semibold tracking-[-0.045em]">{a.score === null ? 'n/a' : `${a.score}%`}</div>
        <p className="mt-2 text-sm font-medium">{a.source === 'ai' ? 'Estimated match' : 'Keyword match'}</p>
        <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-mute">
          {a.source === 'ai' ? 'An AI estimate of how much of this posting your resume shows. It is not your chance of being hired.' : 'The share of recognized skill names in the posting that also appear in your resume. It is not your chance of being hired.'}
        </p>
      </div>
      <div className="min-w-0 space-y-6">
        <p className="max-w-2xl">{a.summary}</p>
        {total > 0 && (
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="mb-2.5 text-sm text-good">On your resume</h3>
              <div className="flex flex-wrap gap-1.5">{a.matchingSkills.length ? a.matchingSkills.map((s) => <Tag key={s} tone="good">{s}</Tag>) : <span className="text-sm text-mute">None of the named skills.</span>}</div>
            </div>
            <div>
              <h3 className="mb-2.5 text-sm text-warn">Not on your resume</h3>
              <div className="flex flex-wrap gap-1.5">{a.missingSkills.length ? a.missingSkills.map((s) => <Tag key={s} tone="warn">{s}</Tag>) : <span className="text-sm text-mute">Nothing missing.</span>}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
