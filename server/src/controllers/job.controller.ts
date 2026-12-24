import type { Request, Response } from 'express';
import { logger } from '../config/logger.js';
import { JobDescription } from '../models/JobDescription.js';
import { analyzeJob, getJob } from '../services/job.service.js';
import { getResume } from '../services/resume.service.js';
import { AppError } from '../utils/errors.js';
import { analyzeBody, idParam, jobBody, pageQuery } from '../validators/index.js';

export async function create(req: Request, res: Response) {
  const { resumeId, ...fields } = jobBody.parse(req.body);
  if (resumeId) await getResume(req.user._id, resumeId);
  let job = await JobDescription.create({ ...fields, userId: req.user._id });
  let analysisError: string | null = null;
  if (resumeId) {
    try {
      job = await analyzeJob(req.user._id, job, resumeId);
    } catch (e) {
      // The posting is saved either way; the page offers to run the comparison again.
      if (!(e instanceof AppError)) throw e;
      logger.warn({ code: e.code }, 'Job analysis failed');
      analysisError = e.message;
    }
  }
  res.status(201).json({ job, analysisError });
}
export async function list(req: Request, res: Response) {
  const { page, limit } = pageQuery.parse(req.query);
  const filter = { userId: req.user._id };
  const [jobs, total] = await Promise.all([
    JobDescription.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).select('-description').lean(),
    JobDescription.countDocuments(filter),
  ]);
  res.json({ jobs, total, page, pages: Math.ceil(total / limit) });
}
export async function get(req: Request, res: Response) {
  res.json({ job: await getJob(req.user._id, idParam.parse(req.params).id) });
}
export async function analyze(req: Request, res: Response) {
  const job = await getJob(req.user._id, idParam.parse(req.params).id);
  res.json({ job: await analyzeJob(req.user._id, job, analyzeBody.parse(req.body).resumeId) });
}
export async function remove(req: Request, res: Response) {
  const job = await getJob(req.user._id, idParam.parse(req.params).id);
  await job.deleteOne();
  res.status(204).end();
}
