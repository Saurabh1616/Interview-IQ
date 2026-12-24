import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { InterviewRow } from '@/components/InterviewList';
import { Button, ConfirmDialog, EmptyState, Input, LinkButton, LoadError, PageHeader, Select, Skeleton } from '@/components/ui';
import { useDebounced, useTitle } from '@/hooks';
import { api } from '@/services/api';
import type { InterviewSummary } from '@/types';
import { TYPE_LABEL, cx, options, plural } from '@/utils/labels';
import { useDeleteInterview } from './Results';

const PERIODS = [{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }];
const SORTS = [{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }, { value: 'highest', label: 'Highest score' }, { value: 'lowest', label: 'Lowest score' }];
const since = (days: string) => {
  if (!days) return '';
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - Number(days));
  return d.toISOString();
};

export default function History() {
  useTitle('Interviews');
  // Filters live in the address, so Back returns to the same list.
  const [params, setParams] = useSearchParams();
  const value = (k: string) => params.get(k) ?? '';
  const set = (changes: Record<string, string>) =>
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.delete('page');
      for (const [k, v] of Object.entries(changes)) if (v) next.set(k, v); else next.delete(k);
      return next;
    }, { replace: true });
  const [search, setSearch] = useState(value('search'));
  const settled = useDebounced(search);
  const applied = value('search');
  useEffect(() => {
    if (settled !== applied) set({ search: settled });
    // Only a settled search term should trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled]);

  const sort = value('sort') || 'newest';
  const query = { search: applied, role: value('role'), type: value('type'), from: since(value('days')), sort, page: value('page') || '1' };
  const { data, error, refetch, isPlaceholderData } = useQuery({ queryKey: ['interviews', query], queryFn: () => api.interviews.list(query), placeholderData: keepPreviousData });
  const [target, setTarget] = useState<InterviewSummary | null>(null);
  const remove = useDeleteInterview(() => setTarget(null));
  const filtered = Boolean(applied || query.role || query.type || query.from);
  const byScore = sort === 'highest' || sort === 'lowest';
  const nothingAtAll = data?.total === 0 && !filtered && !byScore;

  return (
    <>
      <PageHeader title="Interviews" body={data && !nothingAtAll ? plural(data.total, filtered ? 'match' : 'interview', filtered ? 'matches' : 'interviews') : undefined} />
      {error && <LoadError error={error} onRetry={refetch} />}
      {nothingAtAll ? (
        <EmptyState title="No interviews yet" body="Every interview you run is kept here with its answers and feedback, so you can come back to what you said and what to change." action={<LinkButton to="/interviews/new">Set up interview</LinkButton>} />
      ) : (
        <>
          <div className="mb-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))]">
            <div className="relative sm:col-span-2 lg:col-span-1">
              <Search className="pointer-events-none absolute top-3 left-3 size-4 text-mute" aria-hidden />
              <Input type="search" aria-label="Search by role or company" placeholder="Role or company" value={search} maxLength={100} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select aria-label="Role" value={query.role} onChange={(e) => set({ role: e.target.value })} placeholder="All roles" options={(data?.roles ?? []).map((r) => ({ value: r, label: r }))} />
            <Select aria-label="Interview type" value={query.type} onChange={(e) => set({ type: e.target.value })} placeholder="All types" options={options(TYPE_LABEL)} />
            <Select aria-label="Date" value={value('days')} onChange={(e) => set({ days: e.target.value })} placeholder="Any date" options={PERIODS} />
            <Select aria-label="Sort" value={sort} onChange={(e) => set({ sort: e.target.value === 'newest' ? '' : e.target.value })} options={SORTS} />
          </div>
          {!data && !error && <div className="space-y-2">{[0, 1, 2, 3].map((n) => <Skeleton key={n} className="h-16" />)}</div>}
          {data && (data.total ? (
            <ul className={cx('border-y border-line transition-opacity', isPlaceholderData && 'opacity-50')}>
              {data.interviews.map((i) => (
                <InterviewRow key={i._id} interview={i} action={<button onClick={() => setTarget(i)} aria-label={`Delete ${i.targetRole} interview`} className="rounded-md p-2 text-mute hover:bg-bad-soft hover:text-bad"><Trash2 className="size-4" /></button>} />
              ))}
            </ul>
          ) : (
            <div className="py-12">
              <p className="font-medium">{filtered ? 'No interviews match these filters.' : 'No scored interviews yet.'}</p>
              {filtered && <Button variant="secondary" size="sm" className="mt-4" onClick={() => (setSearch(''), setParams({}, { replace: true }))}>Clear filters</Button>}
            </div>
          ))}
          {byScore && Boolean(data?.total) && <p className="mt-3 text-sm text-mute">Sorting by score leaves out unfinished, unscored and demo interviews.</p>}
          {data && data.pages > 1 && (
            <nav aria-label="Pages" className="mt-6 flex items-center justify-between">
              <Button variant="secondary" size="sm" disabled={data.page <= 1} onClick={() => setParams((p) => (p.set('page', String(data.page - 1)), p))}>Previous</Button>
              <span className="nums text-sm text-mute">Page {data.page} of {data.pages}</span>
              <Button variant="secondary" size="sm" disabled={data.page >= data.pages} onClick={() => setParams((p) => (p.set('page', String(data.page + 1)), p))}>Next</Button>
            </nav>
          )}
        </>
      )}
      <ConfirmDialog open={target !== null} onClose={() => setTarget(null)} title="Delete this interview?" body="Its answers, feedback and scores are removed for good, and your progress is recalculated without it." action="Delete interview" loading={remove.isPending} onConfirm={() => target && remove.mutate(target._id)} />
    </>
  );
}
