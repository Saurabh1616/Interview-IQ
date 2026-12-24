import { Link } from 'react-router';
import { EmptyState, LinkButton, LoadError, PageHeader, Skeleton } from '@/components/ui';
import { useJobs, useTitle } from '@/hooks';
import { formatDate } from '@/utils/labels';

export default function Jobs() {
  useTitle('Job descriptions');
  const { data, error, refetch } = useJobs();
  return (
    <>
      <PageHeader title="Job descriptions" body="Each posting is compared with your resume, and shapes the questions you get." actions={data?.jobs.length ? <LinkButton to="/jobs/new">Add job description</LinkButton> : undefined} />
      {error && <LoadError error={error} onRetry={refetch} />}
      {!data && !error && <div className="space-y-3"><Skeleton className="h-16" /><Skeleton className="h-16" /></div>}
      {data?.jobs.length === 0 && (
        <EmptyState title="Start with a posting you would apply to" body="Paste the full text. You will see which of its requirements your resume covers, which it does not, and what an interviewer is likely to bring up." action={<LinkButton to="/jobs/new">Add job description</LinkButton>} />
      )}
      <ul>
        {data?.jobs.map((j) => (
          <li key={j._id} className="relative flex items-center gap-6 border-t border-line px-2 py-4 hover:bg-[color-mix(in_srgb,var(--fg)_3%,transparent)]">
            <div className="min-w-0 flex-1">
              <Link to={`/jobs/${j._id}`} className="block truncate font-medium after:absolute after:inset-0">{j.title}{j.company && <span className="font-normal text-mute"> at {j.company}</span>}</Link>
              <p className="mt-0.5 truncate text-[0.8125rem] text-mute">Added {formatDate(j.createdAt)}{j.analysis?.missingSkills.length ? `. Missing: ${j.analysis.missingSkills.slice(0, 4).join(', ')}` : ''}</p>
            </div>
            <div className="text-right">
              {j.analysis?.score != null ? (
                <><span className="nums text-lg font-semibold">{j.analysis.score}%</span><span className="block text-[0.8125rem] text-mute">{j.analysis.source === 'ai' ? 'estimated match' : 'keyword match'}</span></>
              ) : <span className="text-sm text-mute">Not compared</span>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
