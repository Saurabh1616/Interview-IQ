import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { segment } from '@/components/AnnotatedAnswer';
import { SampleNotice } from '@/components/Feedback';
import { MatchSummary } from '@/components/MatchSummary';
import { newPassword } from '@/utils/forms';
import { formatClock, plural } from '@/utils/labels';

describe('segment', () => {
  const text = 'We added an index and it got faster.';
  it('cuts the answer at quotes, in reading order, losing nothing', () => {
    const { segments, notes } = segment(text, [
      { quote: 'got faster', tone: 'weak', note: 'b' },
      { quote: 'an index', tone: 'strong', note: 'a' },
    ]);
    expect(segments.map((s) => s.text).join('')).toBe(text);
    expect(notes.map((n) => n.note)).toEqual(['a', 'b']);
  });
  it('drops quotes that are not in the answer, and overlapping ones', () => {
    const { notes } = segment(text, [
      { quote: 'never said', tone: 'weak', note: 'x' },
      { quote: 'added an index', tone: 'strong', note: 'kept' },
      { quote: 'an index and', tone: 'weak', note: 'overlaps' },
    ]);
    expect(notes.map((n) => n.note)).toEqual(['kept']);
  });
});

it('says a match score is an estimate, not a hiring chance', () => {
  const analysis = { resumeId: 'r', resumeName: 'cv.pdf', source: 'ai' as const, score: 64, summary: 'Close.', matchingSkills: ['React'], missingSkills: ['AWS'], relevantExperience: [], topics: [] };
  const { rerender } = render(<MatchSummary analysis={analysis} />);
  expect(screen.getByText(/AI estimate.*not your chance of being hired/i)).toBeInTheDocument();
  rerender(<MatchSummary analysis={{ ...analysis, source: 'keywords' }} />);
  expect(screen.getByText('Keyword match')).toBeInTheDocument();
  expect(screen.queryByText(/AI estimate/i)).not.toBeInTheDocument();
});

it('renders the sample notice', () => {
  render(<SampleNotice>Sample only</SampleNotice>);
  expect(screen.getByText('Sample only')).toBeInTheDocument();
});

it('checks passwords the way the server does', () => {
  expect(newPassword.safeParse('short1').success).toBe(false);
  expect(newPassword.safeParse('onlyletters').success).toBe(false);
  expect(newPassword.safeParse('letters-and-9').success).toBe(true);
  expect(newPassword.safeParse('é1'.repeat(30)).success).toBe(false); // over 72 bytes
});

it('formats clocks and counts', () => {
  expect(formatClock(65)).toBe('1:05');
  expect(plural(1, 'question')).toBe('1 question');
  expect(plural(2, 'question')).toBe('2 questions');
});
