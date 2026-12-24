import type { Request, Response } from 'express';
import { Types, type SortOrder } from 'mongoose';
import { Interview } from '../models/Interview.js';
import * as interviews from '../services/interview.service.js';
import { renderReport } from '../services/report.service.js';
import { conflict } from '../utils/errors.js';
import { answerBody, evaluationParams, generateBody, idParam, interviewQuery, startBody } from '../validators/index.js';

const present = interviews.presentInterview;
const id = (req: Request) => idParam.parse(req.params).id;

export async function generate(req: Request, res: Response) {
  const interview = await interviews.generateInterview(req.user._id, generateBody.parse(req.body));
  res.status(201).json({ interview: present(interview) });
}
export async function start(req: Request, res: Response) {
  res.json({ interview: present(await interviews.startInterview(req.user._id, startBody.parse(req.body).interviewId)) });
}
export async function answer(req: Request, res: Response) {
  res.json({ interview: present(await interviews.submitAnswer(req.user._id, id(req), answerBody.parse(req.body))) });
}
/** Scores an answer whose first evaluation failed. */
export async function evaluate(req: Request, res: Response) {
  const params = evaluationParams.parse(req.params);
  const interview = await interviews.getInterview(req.user._id, params.id);
  if (interview.status !== 'in_progress') throw conflict('This interview has ended.', 'not_in_progress');
  res.json({ interview: present(await interviews.evaluateAnswer(interview, new Types.ObjectId(params.questionId))) });
}
export async function nextQuestion(req: Request, res: Response) {
  const { interview, finished } = await interviews.advance(req.user._id, id(req));
  res.json({ interview: present(interview), finished });
}
export async function complete(req: Request, res: Response) {
  res.json({ interview: present(await interviews.completeInterview(req.user._id, id(req))) });
}
export async function finalize(req: Request, res: Response) {
  res.json({ interview: present(await interviews.finalize(req.user._id, id(req))) });
}
export async function get(req: Request, res: Response) {
  res.json({ interview: present(await interviews.getInterview(req.user._id, id(req))) });
}
export async function report(req: Request, res: Response) {
  const interview = await interviews.getInterview(req.user._id, id(req));
  if (interview.status !== 'completed') throw conflict('Finish the interview to export a report.', 'not_completed');
  const name = `interviewiq-${interview.targetRole.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'report'}.pdf`;
  res.type('application/pdf').attachment(name);
  renderReport(interview, req.user.name).pipe(res);
}
export async function remove(req: Request, res: Response) {
  await (await interviews.getInterview(req.user._id, id(req))).deleteOne();
  res.status(204).end();
}

const SORT: Record<string, Record<string, SortOrder>> = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  highest: { overallScore: -1, createdAt: -1 },
  lowest: { overallScore: 1, createdAt: -1 },
};
export async function list(req: Request, res: Response) {
  const q = interviewQuery.parse(req.query);
  const userId = req.user._id;
  const byScore = q.sort === 'highest' || q.sort === 'lowest';
  const pattern = q.search && new RegExp(q.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const filter = {
    userId,
    ...(q.role && { targetRole: q.role }),
    ...(q.type && { interviewType: q.type }),
    ...(q.status && { status: q.status }),
    ...((q.from || q.to) && { createdAt: { ...(q.from && { $gte: new Date(q.from) }), ...(q.to && { $lte: new Date(q.to) }) } }),
    ...(pattern && { $or: [{ targetRole: pattern }, { company: pattern }] }),
    // Sample scores and unscored interviews have no place in a ranking.
    ...(byScore && { overallScore: { $ne: null }, demo: false }),
  };
  const [items, total, roles] = await Promise.all([
    Interview.find(filter)
      .sort(SORT[q.sort])
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .select('targetRole company interviewType difficulty status overallScore demo duration createdAt completedAt')
      .lean(),
    Interview.countDocuments(filter),
    Interview.distinct('targetRole', { userId }),
  ]);
  res.json({ interviews: items, total, page: q.page, pages: Math.ceil(total / q.limit), roles: roles.sort() });
}
