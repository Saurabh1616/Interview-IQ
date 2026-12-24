import { z } from 'zod';
import type { Prompt } from '../services/ai/index.js';
import { truncate } from '../utils/text.js';
import { GROUND_RULES, wrap } from './shared.js';
import { describeContext, type InterviewContext } from './questionGeneration.js';

const list = (n: number, max = 280) => z.array(z.string().trim().min(1).transform((s) => truncate(s, max))).catch([]).transform((a) => a.slice(0, n));

export const reportSchema = z.object({
  summary: z.string().trim().min(20).transform((s) => truncate(s, 900)),
  strengths: list(4),
  weaknesses: list(4),
  missingSkills: list(6, 60),
  topics: list(6, 120),
  plan: z
    .array(z.object({ title: z.string().trim().min(1).transform((s) => truncate(s, 100)), detail: z.string().trim().transform((s) => truncate(s, 320)).catch(''), when: z.string().trim().transform((s) => truncate(s, 40)).catch('') }))
    .catch([])
    .transform((a) => a.slice(0, 5)),
});

export const finalReportPrompt = (args: {
  context: InterviewContext;
  overall: number;
  rounds: { question: string; skill: string; answer: string; score: number | null; missing: string[] }[];
}): Prompt => ({
  name: 'final-report',
  maxTokens: 1800,
  system: `You are an interview coach writing the debrief after a practice interview.\n${GROUND_RULES}`,
  user: `${describeContext(args.context)}

${wrap(
  'transcript',
  args.rounds
    .map((r, i) => `Q${i + 1} (${r.skill}): ${r.question}\nAnswer: ${r.answer ? truncate(r.answer, 900) : '(skipped)'}\nScore: ${r.score ?? 'none'}${r.missing.length ? `\nMissing: ${r.missing.join('; ')}` : ''}`)
    .join('\n\n'),
)}

Overall score: ${args.overall}/10.

JSON shape:
{
  "summary": "three or four sentences: how it went, the pattern across answers, the one change that would help most",
  "strengths": ["pattern seen across answers, with the evidence"],
  "weaknesses": ["pattern seen across answers, with the evidence"],
  "missingSkills": ["skills the role needs that the answers did not demonstrate, 1-4 words each"],
  "topics": ["topic to study"],
  "plan": [{"title": "practice task", "detail": "how to do it", "when": "e.g. Days 1-2"}]
}
Give three to five plan steps that fit within two weeks.`,
});
