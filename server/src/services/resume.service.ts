import { Types } from 'mongoose';
import { logger } from '../config/logger.js';
import { Resume, type ResumeData, type ResumeDoc } from '../models/Resume.js';
import { ResumeChunk } from '../models/ResumeChunk.js';
import { resumeAnalysisPrompt, resumeAnalysisSchema, type ResumeAnalysis } from '../prompts/resumeAnalysis.js';
import { conflict, notFound, unprocessable } from '../utils/errors.js';
import { detectSkills } from '../utils/skills.js';
import { normalize } from '../utils/text.js';
import { AIError, aiConfigured, generateStructured, toAppError } from './ai/index.js';
import { extractPdfText, profileFromRules } from './resumeParser.js';
import { indexResume } from './retrieval.service.js';
import { storage, storageFor } from './storage/index.js';

export const MAX_RESUMES = 10;

export async function analyzeWithAI(text: string): Promise<ResumeAnalysis> {
  const { data } = await generateStructured(resumeAnalysisPrompt(text), resumeAnalysisSchema);
  const haystack = normalize(text);
  const known = new Set(detectSkills(text).map(normalize));
  // Keep only skills the resume really mentions.
  const skills = data.skills.filter((s) => haystack.includes(normalize(s)) || known.has(normalize(s)));
  return { ...data, skills: [...new Set(skills)] };
}

export async function createResume(userId: Types.ObjectId, file: { originalname: string; buffer: Buffer; size: number }) {
  if (!file.buffer.subarray(0, 1024).includes('%PDF-')) throw unprocessable('This file is not a PDF.', 'not_a_pdf');
  if ((await Resume.countDocuments({ userId })) >= MAX_RESUMES) {
    throw conflict(`You can keep up to ${MAX_RESUMES} resumes. Delete one to add another.`, 'resume_limit');
  }
  const { text, pageCount } = await extractPdfText(file.buffer);

  let profile: ResumeAnalysis | undefined;
  if (aiConfigured()) {
    try {
      profile = await analyzeWithAI(text);
    } catch (e) {
      if (!(e instanceof AIError)) throw e;
      // The upload still succeeds; the resume page offers to try the AI again.
    }
  }
  const storagePath = await storage.save(file.buffer, 'resume.pdf');
  const resume = await Resume.create({
    userId,
    // Multer decodes names as latin1; restore UTF-8 and drop control characters.
    filename: Buffer.from(file.originalname, 'latin1').toString('utf8').replace(/[\p{Cc}/\\]/gu, '').slice(0, 160) || 'resume.pdf',
    size: file.size,
    pageCount,
    extractedText: text,
    ...(profile ?? profileFromRules(text)),
    analysisSource: profile ? 'ai' : 'keywords',
    storageDriver: storage.driver,
    storagePath,
  });
  await indexResume(userId, resume._id, text);
  return resume;
}

export async function getResume(userId: Types.ObjectId, id: string | Types.ObjectId): Promise<ResumeDoc> {
  const resume = await Resume.findOne({ _id: id, userId });
  if (!resume) throw notFound('Resume');
  return resume;
}

export async function reanalyzeResume(userId: Types.ObjectId, id: string) {
  const resume = await getResume(userId, id);
  if (!aiConfigured()) throw conflict('Add an AI key on the server to analyze resumes with AI.', 'ai_not_configured');
  try {
    resume.set({ ...(await analyzeWithAI(resume.extractedText)), analysisSource: 'ai' });
  } catch (e) {
    throw e instanceof AIError ? toAppError(e) : e;
  }
  await resume.save();
  await indexResume(userId, resume._id, resume.extractedText);
  return resume;
}

export async function deleteResume(userId: Types.ObjectId, id: string) {
  const resume = await getResume(userId, id);
  await removeStoredFile(resume);
  await ResumeChunk.deleteMany({ resumeId: resume._id });
  await resume.deleteOne();
}

export async function removeStoredFile(resume: Pick<ResumeData, 'storageDriver' | 'storagePath'>) {
  try {
    await storageFor(resume.storageDriver).remove(resume.storagePath);
  } catch (e) {
    logger.warn({ err: (e as Error).message }, 'Stored resume file could not be removed');
  }
}

/** Compact, factual description of a resume for prompts. */
export function resumeBrief(r: ResumeDoc): string {
  return [
    r.headline,
    r.skills.length ? `Skills: ${r.skills.join(', ')}` : '',
    ...r.experience.map((e) => `${[e.title, e.organization, e.period].filter(Boolean).join(', ')}\n${e.highlights.map((h) => `- ${h}`).join('\n')}`),
    ...r.projects.map((p) => `Project: ${p.name}. ${p.description ?? ''} ${p.technologies.length ? `(${p.technologies.join(', ')})` : ''}`),
    ...r.education.map((e) => `Education: ${[e.degree, e.institution, e.period].filter(Boolean).join(', ')}`),
  ]
    .filter((s) => s?.trim())
    .join('\n');
}
