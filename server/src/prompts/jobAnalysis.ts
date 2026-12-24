import { z } from 'zod';
import type { Prompt } from '../services/ai/index.js';
import { LEVEL_LABEL, type ExperienceLevel } from '../utils/domain.js';
import { truncate } from '../utils/text.js';
import { GROUND_RULES, wrap } from './shared.js';

const list = (n: number, max: number) =>
  z.array(z.string().trim().min(1).transform((s) => truncate(s, max))).catch([]).transform((a) => a.slice(0, n));

export const jobAnalysisSchema = z.object({
  score: z.coerce.number().min(0).max(100).transform(Math.round),
  summary: z.string().trim().min(1).transform((s) => truncate(s, 600)),
  requirements: list(12, 200),
  matchingSkills: list(20, 60),
  missingSkills: list(15, 60),
  relevantExperience: list(5, 260),
  topics: list(8, 140),
});
export type JobAnalysis = z.infer<typeof jobAnalysisSchema>;

export const jobAnalysisPrompt = (job: { title: string; company: string; description: string; level: ExperienceLevel }, resume: string): Prompt => ({
  name: 'job-analysis',
  maxTokens: 2000,
  system: `You compare a resume with a job description so a candidate knows what to prepare. You are candid: a weak match gets a low score.\n${GROUND_RULES}`,
  user: `Role: ${job.title}${job.company ? ` at ${job.company}` : ''}. Candidate level: ${LEVEL_LABEL[job.level]}.

${wrap('job', job.description.slice(0, 9000))}

${wrap('resume', resume.slice(0, 9000))}

JSON shape:
{
  "score": 0-100 estimate of how much of what the job asks for the resume evidences,
  "summary": "two or three sentences: the strongest overlap, the biggest gap, and what to prepare first",
  "requirements": ["the job's concrete requirements, most important first"],
  "matchingSkills": ["skills asked for that the resume evidences"],
  "missingSkills": ["skills asked for that the resume does not show"],
  "relevantExperience": ["one sentence tying a real resume item to a requirement"],
  "topics": ["subjects the interviewer is likely to raise, specific to this pairing"]
}`,
});
