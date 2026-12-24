import type { Types } from 'mongoose';
import { logger } from '../config/logger.js';
import { Interview, type InterviewDoc, type Question } from '../models/Interview.js';
import type { JobDoc } from '../models/JobDescription.js';
import { Resume, type ResumeDoc } from '../models/Resume.js';
import { answerEvaluationPrompt, evaluationSchema, type AIEvaluation } from '../prompts/answerEvaluation.js';
import { finalReportPrompt, reportSchema } from '../prompts/finalReport.js';
import { followUpPrompt, followUpSchema } from '../prompts/followUp.js';
import { questionGenerationPrompt, questionSetSchema, type GeneratedQuestion, type InterviewContext } from '../prompts/questionGeneration.js';
import { START_LEVEL } from '../utils/domain.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { detectSkills } from '../utils/skills.js';
import { findVerbatim, mean1, normalize, truncate } from '../utils/text.js';
import type { AnswerInput, GenerateInput } from '../validators/index.js';
import { AIError, aiConfigured, generateStructured, toAppError } from './ai/index.js';
import { DEMO_REPORT, demoEvaluation, demoQuestions } from './demo.js';
import { getJob } from './job.service.js';
import { JobDescription } from '../models/JobDescription.js';
import { getResume, resumeBrief } from './resume.service.js';
import { retrieveResumeContext } from './retrieval.service.js';
import { STRONG, difficultyShift, nextLevel, weightedScore } from './scoring.js';

const MAX_CONTEXT = 6000;

export async function getInterview(userId: Types.ObjectId, id: string | Types.ObjectId): Promise<InterviewDoc> {
  const interview = await Interview.findOne({ _id: id, userId });
  if (!interview) throw notFound('Interview');
  return interview;
}

/** Overview plus the passages closest to what is being discussed. */
async function buildContext(interview: InterviewDoc, resume: ResumeDoc | null, job: JobDoc | null, query: string): Promise<InterviewContext> {
  let resumeText = '';
  if (resume) {
    resumeText =
      resume.extractedText.length <= MAX_CONTEXT
        ? resume.extractedText
        : truncate(`${truncate(resumeBrief(resume), 3000)}\n\nRelevant passages:\n${await retrieveResumeContext(resume._id, query)}`, MAX_CONTEXT);
  }
  return {
    targetRole: interview.targetRole,
    company: interview.company,
    experienceLevel: interview.experienceLevel,
    interviewType: interview.interviewType,
    difficulty: interview.difficulty,
    resume: resumeText,
    job: job ? truncate(job.description, 4000) : '',
  };
}

async function loadContext(interview: InterviewDoc, query: string) {
  const [resume, job] = await Promise.all([
    interview.resumeId ? Resume.findOne({ _id: interview.resumeId, userId: interview.userId }) : null,
    interview.jobDescriptionId ? JobDescription.findOne({ _id: interview.jobDescriptionId, userId: interview.userId }) : null,
  ]);
  return buildContext(interview, resume, job, query);
}

/** Skills that pulled an earlier interview down, weakest first. */
function weakSkills(interview: InterviewDoc): string[] {
  const rows = asked(interview).map((q) => ({
    skill: q.skill,
    score: interview.evaluations.find((e) => e.questionId.equals(q._id))?.score ?? 0,
  }));
  rows.sort((a, b) => a.score - b.score);
  const below = rows.filter((r) => r.score < STRONG);
  return [...new Set((below.length ? below : rows).map((r) => r.skill))].slice(0, 3);
}

/** Questions the candidate has actually seen; later ones are still a plan. */
export const asked = (i: InterviewDoc): Question[] => (i.status === 'ready' ? [] : i.questions.slice(0, i.currentIndex + 1).filter((q) => q.askedAt));

export async function generateInterview(userId: Types.ObjectId, input: GenerateInput): Promise<InterviewDoc> {
  const [resume, job, focus] = await Promise.all([
    input.resumeId ? getResume(userId, input.resumeId) : null,
    input.jobDescriptionId ? getJob(userId, input.jobDescriptionId) : null,
    input.focusInterviewId ? getInterview(userId, input.focusInterviewId) : null,
  ]);
  if (focus && focus.status !== 'completed') throw badRequest('Finish that interview before practicing its weak areas.');

  const { questionCount, focusInterviewId: _focus, ...settings } = input;
  const interview = new Interview({
    ...settings,
    userId,
    company: input.company || job?.company || '',
    demo: !aiConfigured(),
    // Sample scores say nothing about the candidate, so they cannot define weak areas.
    focusSkills: focus && !focus.demo ? weakSkills(focus) : [],
  });

  const recent = await Interview.find({ userId }).sort({ createdAt: -1 }).limit(4).select('questions currentIndex status');
  const avoid = recent.flatMap((i) => asked(i).map((q) => q.text)).slice(0, 24);

  let questions: GeneratedQuestion[];
  if (interview.demo) {
    const wanted = job ? new Set(detectSkills(job.description)) : null;
    const skills = resume?.skills ?? [];
    questions = demoQuestions({
      type: input.interviewType,
      count: questionCount,
      skills: wanted ? [...skills.filter((s) => wanted.has(s)), ...skills.filter((s) => !wanted.has(s))] : skills,
      project: resume?.projects[0]?.name ?? '',
      role: input.targetRole,
      avoid,
    });
  } else {
    const query = [input.targetRole, job?.requirements.join(' ') ?? '', interview.focusSkills.join(' ')].join(' ');
    const context = await buildContext(interview, resume, job, query);
    try {
      const { data } = await generateStructured(
        questionGenerationPrompt(context, questionCount, avoid, interview.focusSkills),
        questionSetSchema(questionCount),
      );
      questions = data.questions;
    } catch (e) {
      throw e instanceof AIError ? toAppError(e) : e;
    }
  }
  const level = START_LEVEL[input.difficulty];
  interview.set('questions', questions.map((q) => ({ ...q, level })));
  return interview.save();
}

export async function startInterview(userId: Types.ObjectId, id: string): Promise<InterviewDoc> {
  const now = new Date();
  await Interview.updateOne(
    { _id: id, userId, status: 'ready' },
    { $set: { status: 'in_progress', startedAt: now, 'questions.0.askedAt': now } },
  );
  return getInterview(userId, id); // Starting twice is harmless.
}

export const timeIsUp = (i: InterviewDoc) => Boolean(i.startedAt && Date.now() > i.startedAt.getTime() + i.duration * 60_000);

export async function submitAnswer(userId: Types.ObjectId, id: string, input: AnswerInput): Promise<InterviewDoc> {
  const interview = await getInterview(userId, id);
  if (interview.status !== 'in_progress') throw conflict('This interview is not in progress.', 'not_in_progress');
  const question = interview.questions[interview.currentIndex]!;
  if (!question._id.equals(input.questionId)) throw conflict('That question is no longer the current one.', 'stale_question');

  // The filter makes a double click or a retry record one answer, not two.
  const saved = await Interview.findOneAndUpdate(
    { _id: id, userId, status: 'in_progress', currentIndex: interview.currentIndex, 'answers.questionId': { $ne: question._id } },
    { $push: { answers: { questionId: question._id, text: input.skipped ? '' : input.text, skipped: input.skipped, source: input.source, seconds: input.seconds } } },
    { returnDocument: 'after' },
  );
  return evaluateAnswer(saved ?? (await getInterview(userId, id)), question._id);
}

/** Scores a stored answer. Safe to call again if an earlier attempt failed. */
export async function evaluateAnswer(interview: InterviewDoc, questionId: Types.ObjectId): Promise<InterviewDoc> {
  const index = interview.questions.findIndex((q) => q._id.equals(questionId));
  const question = interview.questions[index];
  const answer = interview.answers.find((a) => a.questionId.equals(questionId));
  if (!question || !answer) throw notFound('Answer');
  if (answer.skipped || interview.evaluations.some((e) => e.questionId.equals(questionId))) return interview;

  let result: AIEvaluation;
  let engine = 'demo';
  if (interview.demo) {
    result = demoEvaluation(index, question.category);
  } else {
    if (!aiConfigured()) throw conflict('The AI key was removed, so this answer cannot be scored.', 'ai_not_configured');
    try {
      const context = await loadContext(interview, `${question.text} ${question.skill} ${truncate(answer.text, 400)}`);
      const res = await generateStructured(
        answerEvaluationPrompt({ context, question: question.text, category: question.category, skill: question.skill, answer: answer.text }),
        evaluationSchema,
      );
      result = res.data;
      engine = res.engine;
    } catch (e) {
      throw e instanceof AIError ? toAppError(e) : e;
    }
  }
  if (question.category !== 'behavioral') result.star = null;
  if (question.category === 'behavioral' || question.category === 'hr') result.criteria.correctness = null;

  const annotations = result.annotations.flatMap((a) => {
    const quote = findVerbatim(answer.text, a.quote); // Drop anything the candidate did not say.
    return quote ? [{ ...a, quote }] : [];
  });
  const updated = await Interview.findOneAndUpdate(
    { _id: interview._id, 'evaluations.questionId': { $ne: questionId } },
    { $push: { evaluations: { ...result, annotations, questionId, engine, score: weightedScore(result.criteria, question.category) } } },
    { returnDocument: 'after', runValidators: true },
  );
  return updated ?? getInterview(interview.userId, interview._id);
}

/** Moves to the next question, adapting it to the last answer. Idempotent while a question is open. */
export async function advance(userId: Types.ObjectId, id: string): Promise<{ interview: InterviewDoc; finished: boolean }> {
  const interview = await getInterview(userId, id);
  if (interview.status !== 'in_progress') throw conflict('This interview is not in progress.', 'not_in_progress');
  const index = interview.currentIndex;
  const current = interview.questions[index]!;
  const answer = interview.answers.find((a) => a.questionId.equals(current._id));
  if (!answer) return { interview, finished: false };
  const planned = interview.questions[index + 1];
  if (!planned || timeIsUp(interview)) return { interview, finished: true };

  const evaluation = interview.evaluations.find((e) => e.questionId.equals(current._id));
  // Sample scores must not steer a demo interview.
  const shift = interview.demo ? 'hold' : difficultyShift({ skipped: answer.skipped, score: evaluation?.score ?? null });
  const level = nextLevel(current.level, shift);
  let next: Partial<Question> = {};

  if (!interview.demo && aiConfigured()) {
    try {
      const history = asked(interview);
      const { data } = await generateStructured(
        followUpPrompt({
          context: await loadContext(interview, `${planned.text} ${planned.skill}`),
          transcript: history.map((q) => {
            const a = interview.answers.find((x) => x.questionId.equals(q._id));
            return { question: q.text, answer: truncate(a?.text ?? '', 1200), score: interview.evaluations.find((e) => e.questionId.equals(q._id))?.score ?? null };
          }),
          planned: { text: planned.text, category: planned.category, skill: planned.skill, basis: planned.basis },
          shift,
          level,
          allowFollowUp: current.kind !== 'follow_up' && !answer.skipped,
        }),
        followUpSchema,
      );
      const repeated = history.some((q) => normalize(q.text) === normalize(data.text));
      if (!repeated) {
        // The interview type decides what may be asked, not the model.
        const category = interview.interviewType === 'mixed' ? data.category : planned.category;
        next = { ...data, category };
      }
    } catch (e) {
      if (!(e instanceof AIError)) throw e;
      logger.warn({ kind: e.kind }, 'Adaptive question failed, asking the planned one');
    }
  }

  const set: Record<string, unknown> = { currentIndex: index + 1 };
  for (const [key, value] of Object.entries({ ...next, shift, level, askedAt: new Date() })) set[`questions.${index + 1}.${key}`] = value;
  await Interview.updateOne({ _id: id, userId, status: 'in_progress', currentIndex: index }, { $set: set });
  return { interview: await getInterview(userId, id), finished: false };
}

export async function completeInterview(userId: Types.ObjectId, id: string): Promise<InterviewDoc> {
  let interview = await getInterview(userId, id);
  if (interview.status === 'ready') throw conflict('This interview has not started.', 'not_started');

  if (interview.status === 'in_progress') {
    const scores = interview.evaluations.map((e) => e.score);
    await Interview.updateOne(
      { _id: id, userId, status: 'in_progress' },
      { $set: { status: 'completed', completedAt: new Date(), overallScore: mean1(scores) } },
    );
    interview = await getInterview(userId, id);
  }
  return ensureReport(interview);
}

/** Scores any answer whose evaluation failed, then writes the report. Results load even if this fails. */
export async function finalize(userId: Types.ObjectId, id: string): Promise<InterviewDoc> {
  let interview = await getInterview(userId, id);
  if (interview.status !== 'completed') throw conflict('Finish the interview first.', 'not_completed');
  const pending = interview.answers.filter((a) => !a.skipped && !interview.evaluations.some((e) => e.questionId.equals(a.questionId)));
  for (const a of pending) interview = await evaluateAnswer(interview, a.questionId);
  if (pending.length) {
    interview.overallScore = mean1(interview.evaluations.map((e) => e.score));
    interview.report = null;
    await interview.save();
  }
  return ensureReport(interview, true);
}

async function ensureReport(interview: InterviewDoc, rethrow = false): Promise<InterviewDoc> {
  if (interview.report || !interview.evaluations.length || interview.overallScore === null) return interview;
  if (interview.demo) {
    interview.set('report', { ...DEMO_REPORT, engine: 'demo' });
    return interview.save();
  }
  try {
    const { data, engine } = await generateStructured(
      finalReportPrompt({
        context: await loadContext(interview, interview.questions.map((q) => q.skill).join(' ')),
        overall: interview.overallScore ?? 0,
        rounds: asked(interview).map((q) => {
          const e = interview.evaluations.find((x) => x.questionId.equals(q._id));
          return { question: q.text, skill: q.skill, answer: interview.answers.find((a) => a.questionId.equals(q._id))?.text ?? '', score: e?.score ?? null, missing: e?.missing ?? [] };
        }),
      }),
      reportSchema,
    );
    interview.set('report', { ...data, engine });
    return await interview.save();
  } catch (e) {
    if (!(e instanceof AIError)) throw e;
    if (rethrow) throw toAppError(e);
    return interview;
  }
}

/** What the client may see. Upcoming questions stay hidden, and so does feedback until its time. */
export function presentInterview(i: InterviewDoc) {
  const revealFeedback = i.status === 'completed' || i.feedbackMode === 'immediate';
  const { questions, evaluations, ...rest } = i.toObject({ versionKey: false });
  const visible = new Set(asked(i).map((q) => String(q._id)));
  return {
    ...rest,
    questionCount: questions.length,
    questions: questions.filter((q) => visible.has(String(q._id))),
    evaluations: revealFeedback ? evaluations : [],
    unscored: i.answers.filter((a) => !a.skipped && !evaluations.some((e) => e.questionId.equals(a.questionId))).map((a) => a.questionId),
    timeUp: i.status === 'in_progress' && timeIsUp(i),
  };
}
