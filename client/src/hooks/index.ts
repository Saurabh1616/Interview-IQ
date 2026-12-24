import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/services/api';

export const useMeta = () => useQuery({ queryKey: ['meta'], queryFn: api.meta, staleTime: 5 * 60_000 }).data;
export const useResumes = () => useQuery({ queryKey: ['resumes'], queryFn: api.resumes.list });
export const useJobs = () => useQuery({ queryKey: ['jobs'], queryFn: () => api.jobs.list() });

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | InterviewIQ`;
  }, [title]);
}
export function useDebounced<T>(value: T, ms = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}
