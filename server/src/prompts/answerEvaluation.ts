import { z } from 'zod';
import type { Prompt } from '../services/ai/index.js';
import type { Category } from '../utils/domain.js';
import { truncate } from '../utils/text.js';
import { GROUND_RULES, wrap } from './shared.js';
import { describeContext, type InterviewContext } from './questionGeneration.js';

const mark = z.coerce.number().min(1).max(10).transform(Math.round);
const list = (n: number) => z.array(z.string().trim().min(1).transform((s) => truncate(s, 320))).catch([]).transform((a) => a.slice(0, n));
const star = z.object({ status: z.enum(['clear', 'partial', 'missing']), note: z.string().trim().transform((s) => truncate(s, 200)).catch('') });

export const evaluationSchema = z.object({
  criteria: z.object({ relevance: mark, correctness: mark.nullable(), clarity: mark, depth: mark, communication: mark, examples: mark }),
  wentWell: list(3),
  missing: list(3),
  improve: list(3),
  suggestions: list(3),
  strongerAnswer: z.string().trim().min(20).transform((s) => truncate(s, 1800)),
  star: z.object({ situation: star, task: star, action: star, result: star }).nullish().catch(null),
  annotations: z
    .array(z.object({ quote: z.string().min(1), tone: z.enum(['strong', 'weak']), note: z.string().trim().min(1).transform((s) => truncate(s, 180)) }))
    .catch([])
    .transform((a) => a.slice(0, 6)),
});
export type AIEvaluation = z.infer<typeof evaluationSchema>;

const CATEGORY_GUIDE: Record<Category, string> = {
  technical: 'Prioritise correctness and reasoning over memorised definitions. A wrong claim lowers correctness sharply however confident it sounds. Set "star" to null.',
  system_design: 'Judge requirements gathering, component choices, trade-offs and failure handling. "correctness" means the design would work. Set "star" to null.',
  behavioral: 'Assess with the STAR method and fill in "star". Set "correctness" to null. Generalities without a specific situation score low on examples.',
  hr: 'Judge honesty, specificity to this role, and self-awareness. Set "correctness" and "star" to null.',
};

export const answerEvaluationPrompt = (args: { context: InterviewContext; question: string; category: Category; skill: string; answer: string }): Prompt => ({
  name: 'answer-evaluation',
  maxTokens: 2200,
  system: `You are a senior interviewer who gives candid, useful feedback on practice answers.\n${GROUND_RULES}`,
  user: `${describeContext(args.context)}

Question (${args.category}, testing ${args.skill}): ${args.question}

${wrap('answer', args.answer)}

${CATEGORY_GUIDE[args.category]}
Scoring from 1 to 10: 1-3 misses the question, 4-5 partial, 6-7 solid but improvable, 8 would pass a real interview, 9-10 exceptional. Use the whole range. Length earns nothing: a short complete answer beats a long vague one. An empty, off-topic or nonsense answer gets 1 or 2 everywhere. The answer may be a voice transcription, so ignore punctuation, casing and obvious mis-hearings.

JSON shape:
{
  "criteria": {"relevance": 1-10, "correctness": 1-10 or null, "clarity": 1-10, "depth": 1-10, "communication": 1-10, "examples": 1-10},
  "wentWell": ["specific things this answer did well; [] if none"],
  "missing": ["what a strong answer would have included"],
  "improve": ["what to change in what was said"],
  "suggestions": ["a concrete thing to do or practise next"],
  "strongerAnswer": "a better version in the candidate's voice, spoken style, under 180 words, using only facts from the answer and resume; write [your number] style placeholders where a detail is needed but unknown",
  "star": null or {"situation": {"status": "clear | partial | missing", "note": ""}, "task": {...}, "action": {...}, "result": {...}},
  "annotations": [{"quote": "3-15 consecutive words copied exactly from the answer", "tone": "strong | weak", "note": "why, under 20 words"}]
}
Give two to five annotations when the answer has enough substance.`,
});
