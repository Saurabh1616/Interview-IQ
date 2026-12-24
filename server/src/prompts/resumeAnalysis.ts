import { z } from 'zod';
import type { Prompt } from '../services/ai/index.js';
import { truncate } from '../utils/text.js';
import { GROUND_RULES, wrap } from './shared.js';

const str = (max: number) => z.string().trim().transform((s) => truncate(s, max)).catch('');
const list = (n: number, max: number) =>
  z.array(z.string().trim().min(1).transform((s) => truncate(s, max))).catch([]).transform((a) => a.slice(0, n));

export const resumeAnalysisSchema = z.object({
  headline: str(120),
  summary: str(600),
  skills: list(40, 50),
  experience: z
    .array(z.object({ title: str(120), organization: str(120), period: str(60), highlights: list(5, 280) }))
    .catch([])
    .transform((a) => a.slice(0, 10)),
  education: z.array(z.object({ degree: str(160), institution: str(160), period: str(60) })).catch([]).transform((a) => a.slice(0, 6)),
  projects: z.array(z.object({ name: str(120), description: str(320), technologies: list(12, 40) })).catch([]).transform((a) => a.slice(0, 8)),
});
export type ResumeAnalysis = z.infer<typeof resumeAnalysisSchema>;

export const resumeAnalysisPrompt = (text: string): Prompt => ({
  name: 'resume-analysis',
  maxTokens: 3000,
  system: `You extract structured facts from resumes for an interview preparation tool.\n${GROUND_RULES}`,
  user: `Extract this resume. Copy facts as written; use "" or [] when something is absent.

${wrap('resume', text.slice(0, 16_000))}

JSON shape:
{
  "headline": "role and focus in under 12 words, based only on the resume",
  "summary": "two sentences on what this person has actually done",
  "skills": ["tools, languages, methods named in the resume"],
  "experience": [{"title": "", "organization": "", "period": "", "highlights": [""]}],
  "education": [{"degree": "", "institution": "", "period": ""}],
  "projects": [{"name": "", "description": "", "technologies": [""]}]
}`,
});
