import { Link } from 'react-router';
import type { InterviewSummary } from '@/types';
import { DIFFICULTY_LABEL, TYPE_LABEL, formatDate } from '@/utils/labels';
import { ScoreScale } from './Score';
import { Tag } from './ui';

export const interviewPath = (i: Pick<InterviewSummary, '_id' | 'status'>) => (i.status === 'completed' ? `/interviews/${i._id}` : `/interviews/${i._id}/live`);

function Outcome({ i }: { i: InterviewSummary }) {
  if (i.status !== 'completed') return <Tag tone="accent">{i.status === 'ready' ? 'Not started' : 'In progress'}</Tag>;
  if (i.demo) return <Tag tone="warn">Sample</Tag>;
  if (i.overallScore === null) return <span className="text-sm text-mute">Not scored</span>;
  return (
    <span className="flex items-center gap-3">
      <ScoreScale score={i.overallScore} size="sm" className="hidden w-24 sm:flex" />
      <span className="nums w-8 text-right font-medium">{i.overallScore.toFixed(1)}</span>
    </span>
  );
}
export function InterviewRow({ interview: i, action }: { interview: InterviewSummary; action?: React.ReactNode }) {
  return (
    <li className="group relative flex items-center gap-4 border-t border-line px-2 py-3.5 first:border-t-0 hover:bg-[color-mix(in_srgb,var(--fg)_3%,transparent)]">
      <div className="min-w-0 flex-1">
        <Link to={interviewPath(i)} className="block truncate font-medium after:absolute after:inset-0">
          {i.targetRole}
          {i.company && <span className="font-normal text-mute"> at {i.company}</span>}
        </Link>
        <div className="mt-0.5 text-[0.8125rem] text-mute">
          {TYPE_LABEL[i.interviewType]}, {DIFFICULTY_LABEL[i.difficulty].toLowerCase()}, {formatDate(i.completedAt ?? i.createdAt)}
        </div>
      </div>
      <Outcome i={i} />
      {action && <div className="relative z-10">{action}</div>}
    </li>
  );
}
