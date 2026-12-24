import { z } from 'zod';
import { DIFFICULTIES, EXPERIENCE_LEVELS, INTERVIEW_TYPES, QUESTION_COUNTS } from '../utils/domain.js';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Not a valid id.');
const emptyToNull = z.literal('').transform(() => null);
const optionalId = z.union([objectId, emptyToNull]).nullish().transform((v) => v ?? null);
const email = z.string().trim().toLowerCase().max(200).pipe(z.email('Enter a valid email address.'));
// bcrypt reads only the first 72 bytes, so longer passwords are refused rather than silently cut.
const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .refine((p) => Buffer.byteLength(p) <= 72, 'Use 72 characters or fewer.')
  .refine((p) => /\p{L}/u.test(p) && /[^\p{L}]/u.test(p), 'Include a letter and a number or symbol.');

export const idParam = z.object({ id: objectId });
export const evaluationParams = z.object({ id: objectId, questionId: objectId });

export const registerBody = z.object({ name: z.string().trim().min(1, 'Enter your name.').max(80), email, password });
export const loginBody = z.object({ email, password: z.string().min(1).max(200) });
export const forgotBody = z.object({ email });
export const resetBody = z.object({ token: z.string().min(20).max(200), password });
export const deleteAccountBody = z.object({ password: z.string().max(200).default(''), email: z.string().trim().toLowerCase().max(200).default('') });
export const profileBody = z
  .object({
    name: z.string().trim().min(1, 'Enter your name.').max(80),
    currentRole: z.string().trim().max(120),
    targetRole: z.string().trim().max(120),
    experienceLevel: z.enum([...EXPERIENCE_LEVELS, '']),
    interviewType: z.enum([...INTERVIEW_TYPES, '']),
    onboarded: z.literal(true),
  })
  .partial();

export const jobBody = z.object({
  title: z.string().trim().min(2, 'Enter the job title.').max(140),
  company: z.string().trim().max(140).default(''),
  description: z.string().trim().min(80, 'Paste the full posting: at least 80 characters.').max(20_000, 'Keep the posting under 20,000 characters.'),
  experienceLevel: z.enum(EXPERIENCE_LEVELS),
  interviewType: z.enum(INTERVIEW_TYPES),
  resumeId: optionalId,
});
export const analyzeBody = z.object({ resumeId: objectId });

export const generateBody = z.object({
  resumeId: optionalId,
  jobDescriptionId: optionalId,
  focusInterviewId: optionalId,
  targetRole: z.string().trim().min(2, 'Enter the role you are interviewing for.').max(140),
  company: z.string().trim().max(140).default(''),
  experienceLevel: z.enum(EXPERIENCE_LEVELS),
  interviewType: z.enum(INTERVIEW_TYPES),
  difficulty: z.enum(DIFFICULTIES),
  questionCount: z.literal(QUESTION_COUNTS),
  duration: z.number().int().min(5).max(120),
  feedbackMode: z.enum(['immediate', 'end']).default('immediate'),
});
export type GenerateInput = z.infer<typeof generateBody>;

export const startBody = z.object({ interviewId: objectId });
export const answerBody = z
  .object({
    questionId: objectId,
    text: z.string().trim().max(8000, 'Keep answers under 8,000 characters.').default(''),
    skipped: z.boolean().default(false),
    source: z.enum(['text', 'voice']).default('text'),
    seconds: z.number().min(0).max(4 * 3600).default(0),
  })
  .refine((a) => a.skipped || a.text.length >= 2, { message: 'Write an answer, or skip the question.', path: ['text'] });
export type AnswerInput = z.infer<typeof answerBody>;

export const pageQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(20) });
export const interviewQuery = pageQuery.extend({
  search: z.string().trim().max(100).default(''),
  role: z.string().trim().max(140).default(''),
  type: z.enum(INTERVIEW_TYPES).optional(),
  status: z.enum(['ready', 'in_progress', 'completed']).optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  sort: z.enum(['newest', 'oldest', 'highest', 'lowest']).default('newest'),
});
