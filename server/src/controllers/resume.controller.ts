import type { Request, Response } from 'express';
import { Resume } from '../models/Resume.js';
import * as resumes from '../services/resume.service.js';
import { storageFor } from '../services/storage/index.js';
import { badRequest } from '../utils/errors.js';
import { idParam } from '../validators/index.js';

const HIDDEN = '-storagePath -storageDriver -userId -__v';
const present = (r: { toObject(): object }) => {
  const { storagePath: _p, storageDriver: _d, userId: _u, __v, ...rest } = r.toObject() as Record<string, unknown>;
  return rest;
};

export async function upload(req: Request, res: Response) {
  if (!req.file) throw badRequest('Choose a PDF to upload.');
  res.status(201).json({ resume: present(await resumes.createResume(req.user._id, req.file)) });
}
export async function list(req: Request, res: Response) {
  const items = await Resume.find({ userId: req.user._id }).sort({ createdAt: -1 }).select(`${HIDDEN} -extractedText`).lean();
  res.json({ resumes: items, limit: resumes.MAX_RESUMES });
}
export async function get(req: Request, res: Response) {
  res.json({ resume: present(await resumes.getResume(req.user._id, idParam.parse(req.params).id)) });
}
export async function file(req: Request, res: Response) {
  const resume = await resumes.getResume(req.user._id, idParam.parse(req.params).id);
  const data = await storageFor(resume.storageDriver).read(resume.storagePath);
  res
    .type('application/pdf')
    .set('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(resume.filename)}`)
    .set('Cache-Control', 'private, no-store')
    .send(data);
}
export async function reanalyze(req: Request, res: Response) {
  res.json({ resume: present(await resumes.reanalyzeResume(req.user._id, idParam.parse(req.params).id)) });
}
export async function remove(req: Request, res: Response) {
  await resumes.deleteResume(req.user._id, idParam.parse(req.params).id);
  res.status(204).end();
}
