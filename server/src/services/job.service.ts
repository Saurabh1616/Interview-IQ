import type { Types } from 'mongoose';
import { JobDescription, type JobDoc } from '../models/JobDescription.js';
import type { ResumeDoc } from '../models/Resume.js';
import { jobAnalysisPrompt, jobAnalysisSchema } from '../prompts/jobAnalysis.js';
import { notFound } from '../utils/errors.js';
import { detectSkills } from '../utils/skills.js';
import { AIError, aiConfigured, generateStructured, toAppError } from './ai/index.js';
import { getResume } from './resume.service.js';

export async function getJob(userId: Types.ObjectId, id: string | Types.ObjectId): Promise<JobDoc> {
  const job = await JobDescription.findOne({ _id: id, userId });
  if (!job) throw notFound('Job description');
  return job;
}

/** Counts skill names that appear in both texts. No judgement, and labelled that way in the UI. */
export function compareByKeywords(job: { title: string; description: string }, resume: Pick<ResumeDoc, 'extractedText' | 'skills'>) {
  const wanted = detectSkills(`${job.title}\n${job.description}`);
  const have = new Set([...detectSkills(resume.extractedText), ...resume.skills]);
  const matchingSkills = wanted.filter((s) => have.has(s));
  const missingSkills = wanted.filter((s) => !have.has(s));
  const score = wanted.length >= 3 ? Math.round((matchingSkills.length / wanted.length) * 100) : null;
  return {
    score,
    requirements: wanted,
    matchingSkills,
    missingSkills,
    relevantExperience: resume.extractedText
      .split('\n')
      .filter((l) => l.length > 40 && matchingSkills.some((s) => detectSkills(l).includes(s)))
      .slice(0, 4),
    topics: [...missingSkills.slice(0, 4), ...matchingSkills.slice(0, 4)],
    summary: wanted.length
      ? `The posting names ${wanted.length} skills we recognize, and your resume mentions ${matchingSkills.length} of them. This is a word match only: it does not judge depth or experience.`
      : 'We did not recognize any skill names in this posting, so there is nothing to compare. Your interview will still use the text.',
  };
}

export async function analyzeJob(userId: Types.ObjectId, job: JobDoc, resumeId: string) {
  const resume = await getResume(userId, resumeId);
  const base = { resumeId: resume._id, resumeName: resume.filename, createdAt: new Date() };
  if (!aiConfigured()) {
    const { requirements, ...rest } = compareByKeywords(job, resume);
    job.set({ requirements, analysis: { ...base, ...rest, source: 'keywords' } });
  } else {
    try {
      const { data } = await generateStructured(
        jobAnalysisPrompt({ title: job.title, company: job.company, description: job.description, level: job.experienceLevel }, resume.extractedText),
        jobAnalysisSchema,
      );
      const { requirements, ...rest } = data;
      job.set({ requirements, analysis: { ...base, ...rest, source: 'ai' } });
    } catch (e) {
      throw e instanceof AIError ? toAppError(e) : e;
    }
  }
  await job.save();
  return job;
}
