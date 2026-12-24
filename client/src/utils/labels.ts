import type { Category, Criterion, Difficulty, ExperienceLevel, InterviewType } from '@/types';

export const TYPE_LABEL: Record<InterviewType, string> = { technical: 'Technical', behavioral: 'Behavioral', hr: 'HR', system_design: 'System design', mixed: 'Mixed' };
export const CATEGORY_LABEL: Record<Category, string> = TYPE_LABEL;
export const LEVEL_LABEL: Record<ExperienceLevel, string> = {
  student: 'Student or intern',
  entry: 'Entry level, 0 to 2 years',
  mid: 'Mid level, 2 to 5 years',
  senior: 'Senior, 5 or more years',
  lead: 'Lead or manager',
};
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
export const CRITERION_LABEL: Record<Criterion, string> = {
  relevance: 'Relevance',
  correctness: 'Correctness',
  clarity: 'Clarity',
  depth: 'Depth',
  communication: 'Communication',
  examples: 'Practical examples',
};
export const options = <K extends string>(labels: Record<K, string>) => (Object.entries(labels) as [K, string][]).map(([value, label]) => ({ value, label }));

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export const formatShortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
export const formatClock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
export const formatSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const signed = (n: number) => (n > 0 ? `+${n.toFixed(1)}` : n.toFixed(1).replace('-', '−'));
export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

export type Band = 'good' | 'fair' | 'low';
/** The same thresholds the server uses to adapt difficulty. */
export const band = (score: number): Band => (score >= 7.5 ? 'good' : score <= 4.5 ? 'low' : 'fair');
