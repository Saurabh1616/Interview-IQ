import type { Types } from 'mongoose';
import { Interview, type InterviewData } from '../models/Interview.js';
import { JobDescription } from '../models/JobDescription.js';
import { Resume } from '../models/Resume.js';
import { CRITERIA, INTERVIEW_TYPES } from '../utils/domain.js';
import { mean, mean1, round1 } from '../utils/text.js';

type Row = InterviewData & { _id: Types.ObjectId };

/** Scored, finished, non-demo interviews, oldest first. The only input to any statistic. */
async function scoredInterviews(userId: Types.ObjectId): Promise<Row[]> {
  const rows = await Interview.find({ userId, status: 'completed', demo: false, overallScore: { $ne: null } })
    .sort({ completedAt: -1 })
    .limit(200)
    .select('-report')
    .lean<Row[]>();
  return rows.reverse();
}

const rounds = (rows: Row[]) =>
  rows.flatMap((i) =>
    i.evaluations.flatMap((e) => {
      const q = i.questions.find((x) => String(x._id) === String(e.questionId));
      return q ? [{ skill: q.skill, category: q.category, score: e.score, criteria: e.criteria, at: i.completedAt! }] : [];
    }),
  );
type Round = ReturnType<typeof rounds>[number];

function groupBy<T>(items: T[], key: (t: T) => string) {
  const map = new Map<string, T[]>();
  for (const item of items) map.set(key(item), [...(map.get(key(item)) ?? []), item]);
  return map;
}

function skillBreakdown(rs: Round[]) {
  return [...groupBy(rs, (r) => r.skill.toLowerCase()).values()]
    .map((g) => {
      const half = Math.floor(g.length / 2);
      return {
        skill: g.at(-1)!.skill,
        average: mean1(g.map((r) => r.score))!,
        count: g.length,
        // Later answers against earlier ones; needs two of each to mean anything.
        change: g.length >= 4 ? round1(mean(g.slice(-half).map((r) => r.score))! - mean(g.slice(0, half).map((r) => r.score))!) : null,
      };
    })
    .sort((a, b) => b.count - a.count || b.average - a.average);
}

const criteriaBreakdown = (rs: Round[]) =>
  CRITERIA.map((c) => ({ criterion: c, average: mean1(rs.map((r) => r.criteria[c]).filter((n): n is number => typeof n === 'number')) }));

const trend = (rows: Row[]) =>
  rows.map((i) => ({ id: i._id, at: i.completedAt, score: i.overallScore!, role: i.targetRole, type: i.interviewType }));

/** Average of the later half minus the earlier half. */
function overallChange(rows: Row[]) {
  if (rows.length < 4) return null;
  const half = Math.floor(rows.length / 2);
  return round1(mean(rows.slice(-half).map((r) => r.overallScore!))! - mean(rows.slice(0, half).map((r) => r.overallScore!))!);
}

export async function dashboard(userId: Types.ObjectId) {
  const [rows, recent, open, resumes, jobs, demoCount] = await Promise.all([
    scoredInterviews(userId),
    Interview.find({ userId }).sort({ createdAt: -1 }).limit(5).select('targetRole company interviewType difficulty status overallScore demo createdAt completedAt').lean(),
    Interview.findOne({ userId, status: 'in_progress' }).sort({ startedAt: -1 }).select('targetRole').lean(),
    Resume.countDocuments({ userId }),
    JobDescription.countDocuments({ userId }),
    Interview.countDocuments({ userId, demo: true, status: 'completed' }),
  ]);
  const rs = rounds(rows);
  const scores = rows.map((r) => r.overallScore!);
  const skills = skillBreakdown(rs);
  const weakest = [...skills].sort((a, b) => a.average - b.average)[0];

  // First unmet step wins.
  const nextAction = open
    ? { kind: 'resume_interview', interviewId: open._id, role: open.targetRole }
    : !resumes
      ? { kind: 'upload_resume' }
      : !jobs
        ? { kind: 'add_job' }
        : !rows.length
          ? { kind: 'first_interview' }
          : weakest && weakest.average < 7
            ? { kind: 'practice_skill', skill: weakest.skill, average: weakest.average, interviewId: rows.findLast((r) => r.questions.some((q) => q.skill.toLowerCase() === weakest.skill.toLowerCase()))!._id }
            : { kind: 'raise_difficulty' };

  return {
    totals: {
      interviews: rows.length,
      averageScore: mean1(scores),
      bestScore: scores.length ? Math.max(...scores) : null,
      questionsPracticed: rs.length,
    },
    change: overallChange(rows),
    trend: trend(rows).slice(-20),
    skills: skills.slice(0, 6),
    criteria: criteriaBreakdown(rs),
    recent,
    nextAction,
    demoInterviews: demoCount,
  };
}

export async function progress(userId: Types.ObjectId) {
  const rows = await scoredInterviews(userId);
  const rs = rounds(rows);
  const byType = INTERVIEW_TYPES.map((type) => {
    const s = rows.filter((r) => r.interviewType === type).map((r) => r.overallScore!);
    return { type, average: mean1(s), count: s.length };
  }).filter((t) => t.count);

  const isTechnical = (r: Round) => r.category === 'technical' || r.category === 'system_design';
  const comparison = rows
    .map((i) => {
      const own = rounds([i]);
      return {
        at: i.completedAt,
        technical: mean1(own.filter(isTechnical).map((r) => r.score)),
        behavioral: mean1(own.filter((r) => !isTechnical(r)).map((r) => r.score)),
      };
    });

  const skills = skillBreakdown(rs);
  const reliable = skills.filter((s) => s.count >= 2);
  const categories = [...groupBy(rs, (r) => r.category)].filter(([, g]) => g.length >= 3).map(([category, g]) => ({ category, average: mean1(g.map((r) => r.score))!, count: g.length }));

  return {
    count: rows.length,
    trend: trend(rows),
    change: overallChange(rows),
    byType,
    comparison,
    technicalAverage: mean1(rs.filter(isTechnical).map((r) => r.score)),
    behavioralAverage: mean1(rs.filter((r) => !isTechnical(r)).map((r) => r.score)),
    skills,
    criteria: criteriaBreakdown(rs),
    insights: {
      strongestCategory: categories.length >= 2 ? categories.sort((a, b) => b.average - a.average)[0] : null,
      needsWork: reliable.filter((s) => s.average < 7).sort((a, b) => a.average - b.average).slice(0, 3),
      mostImproved: reliable.filter((s) => (s.change ?? 0) > 0).sort((a, b) => b.change! - a.change!)[0] ?? null,
    },
  };
}
