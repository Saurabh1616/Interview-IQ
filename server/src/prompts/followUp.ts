import { z } from 'zod';
import type { Prompt } from '../services/ai/index.js';
import { GROUND_RULES, wrap } from './shared.js';
import { describeContext, generatedQuestion, type GeneratedQuestion, type InterviewContext } from './questionGeneration.js';

export const followUpSchema = generatedQuestion.extend({ kind: z.enum(['planned', 'follow_up']).catch('planned') });

export type Shift = 'up' | 'hold' | 'down';

const SHIFT_GUIDE: Record<Shift, string> = {
  up: 'The last answer was strong. Make the next question harder: more constraints, a trade-off, or a failure case.',
  hold: 'The last answer was adequate. Keep the difficulty where it is.',
  down: 'The last answer was weak or skipped. Ask something simpler that checks the underlying concept, or a more concrete version.',
};

export const followUpPrompt = (args: {
  context: InterviewContext;
  transcript: { question: string; answer: string; score: number | null }[];
  planned: GeneratedQuestion;
  shift: Shift;
  level: number;
  allowFollowUp: boolean;
}): Prompt => ({
  name: 'adaptive-follow-up',
  maxTokens: 500,
  system: `You are a professional interviewer in the middle of a live interview. You ask one question at a time and never reveal model answers or scores.\n${GROUND_RULES}`,
  user: `${describeContext(args.context)}

${wrap(
  'transcript',
  args.transcript.map((t) => `Interviewer: ${t.question}\nCandidate: ${t.answer || '(skipped)'}${t.score === null ? '' : `\n[internal score ${t.score}/10]`}`).join('\n\n'),
)}

The plan's next question is about "${args.planned.skill}" (${args.planned.category}): ${args.planned.text}

${SHIFT_GUIDE[args.shift]} Target difficulty: ${args.level} on a scale of 1 to 5.
${
  args.allowFollowUp
    ? 'Choose one: "follow_up" if something the candidate just said deserves probing, or "planned" to move to the planned topic, adjusted for difficulty and for what has been said.'
    : 'Use "planned": move to the planned topic, adjusted for difficulty and for what has been said.'
}
Do not repeat a question already asked. One question, at most three sentences, spoken style. Do not comment on the quality of the last answer.

JSON shape:
{"kind": "planned | follow_up", "text": "", "category": "${args.planned.category}", "skill": "1-3 words", "basis": "what prompted it, under 15 words"}`,
});
