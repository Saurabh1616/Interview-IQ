import { z } from 'zod';
import type { Prompt } from '../services/ai/index.js';
import { CATEGORIES, LEVEL_LABEL, TYPE_LABEL, type Difficulty, type ExperienceLevel, type InterviewType } from '../utils/domain.js';
import { truncate } from '../utils/text.js';
import { GROUND_RULES, wrap } from './shared.js';

export interface InterviewContext {
  targetRole: string;
  company: string;
  experienceLevel: ExperienceLevel;
  interviewType: InterviewType;
  difficulty: Difficulty;
  resume: string;
  job: string;
}

export const generatedQuestion = z.object({
  text: z.string().trim().min(12).max(700),
  category: z.enum(CATEGORIES),
  skill: z.string().trim().min(2).transform((s) => truncate(s, 48)),
  basis: z.string().trim().transform((s) => truncate(s, 160)).catch(''),
});
export type GeneratedQuestion = z.infer<typeof generatedQuestion>;

export const questionSetSchema = (count: number) =>
  z.object({ questions: z.array(generatedQuestion).min(count).transform((q) => q.slice(0, count)) });

export const describeContext = (c: InterviewContext) =>
  [
    `Role: ${c.targetRole}${c.company ? ` at ${c.company}` : ''}. Candidate level: ${LEVEL_LABEL[c.experienceLevel]}.`,
    c.job && wrap('job', c.job),
    c.resume ? wrap('resume', c.resume) : 'No resume was supplied. Do not refer to one.',
  ]
    .filter(Boolean)
    .join('\n\n');

const TYPE_GUIDE: Record<InterviewType, string> = {
  technical: 'Every question has category "technical": reasoning about code, tools and trade-offs the candidate has used or the job needs. Prefer "how did you" and "what would happen if" over definitions.',
  behavioral: 'Every question has category "behavioral" and asks for one specific past situation, so it can be answered with situation, task, action, result.',
  hr: 'Every question has category "hr": motivation, fit, expectations, career direction, working style. Tie each to this role or this history.',
  system_design: 'Every question has category "system_design": designing or scaling something close to what the job builds or the resume describes, pitched at the candidate level.',
  mixed: 'Use a mix of categories, ordered as a real interview would run: open with background, then technical and system design, then behavioral, then hr.',
};

export const questionGenerationPrompt = (c: InterviewContext, count: number, avoid: string[], focus: string[]): Prompt => ({
  name: 'question-generation',
  maxTokens: 250 * count + 400,
  system: `You are an experienced interviewer preparing a ${TYPE_LABEL[c.interviewType].toLowerCase()} interview.\n${GROUND_RULES}`,
  user: `${describeContext(c)}

Prepare exactly ${count} questions at ${c.difficulty} difficulty.
${TYPE_GUIDE[c.interviewType]}
- When a resume is supplied, at least half the questions name a specific project, employer or technology from it.
- Each question asks one thing, in the words an interviewer would say aloud, at most three sentences.
- Do not hint at the ideal answer.
- Cover different skills. No two questions overlap.
${focus.length ? `- The candidate is practising weak areas. Concentrate on: ${focus.join(', ')}.\n` : ''}${avoid.length ? `- Do not repeat or lightly reword any of these earlier questions:\n${wrap('avoid', avoid.map((q) => `- ${q}`).join('\n'))}\n` : ''}
JSON shape:
{"questions": [{"text": "", "category": "technical | behavioral | hr | system_design", "skill": "the one skill tested, 1-3 words", "basis": "which resume or job detail prompted it, under 15 words, or empty"}]}`,
});
