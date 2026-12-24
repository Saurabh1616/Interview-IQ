import type { AIEvaluation } from '../prompts/answerEvaluation.js';
import type { Shift } from '../prompts/followUp.js';
import { CRITERIA, type Category, type Criterion } from '../utils/domain.js';
import { round1 } from '../utils/text.js';

/**
 * The model marks each criterion; the overall score is computed here so it is
 * consistent between answers and can be explained.
 */
const WEIGHTS: Record<Category, Record<Criterion, number>> = {
  technical: { relevance: 20, correctness: 35, clarity: 10, depth: 20, communication: 5, examples: 10 },
  system_design: { relevance: 15, correctness: 30, clarity: 10, depth: 30, communication: 10, examples: 5 },
  behavioral: { relevance: 20, correctness: 0, clarity: 15, depth: 20, communication: 15, examples: 30 },
  hr: { relevance: 30, correctness: 0, clarity: 20, depth: 15, communication: 20, examples: 15 },
};

export function weightedScore(criteria: AIEvaluation['criteria'], category: Category): number {
  let total = 0;
  let weight = 0;
  for (const c of CRITERIA) {
    const value = criteria[c];
    if (value === null) continue;
    total += value * WEIGHTS[category][c];
    weight += WEIGHTS[category][c];
  }
  return round1(total / weight);
}

export const STRONG = 7.5;
export const WEAK = 4.5;

export function difficultyShift(last: { skipped: boolean; score: number | null }): Shift {
  if (last.skipped) return 'down';
  if (last.score === null) return 'hold';
  return last.score >= STRONG ? 'up' : last.score <= WEAK ? 'down' : 'hold';
}
export const nextLevel = (level: number, shift: Shift) => Math.min(5, Math.max(1, level + (shift === 'up' ? 1 : shift === 'down' ? -1 : 0)));
