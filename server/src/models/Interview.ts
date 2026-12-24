import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import { CATEGORIES, DIFFICULTIES, EXPERIENCE_LEVELS, INTERVIEW_TYPES } from '../utils/domain.js';

const sub = { _id: false } as const;

const questionSchema = new Schema({
  text: { type: String, required: true },
  category: { type: String, enum: CATEGORIES, required: true },
  skill: { type: String, required: true },
  /** 1-5; moves with the candidate's answers. */
  level: { type: Number, required: true },
  kind: { type: String, enum: ['planned', 'follow_up'], default: 'planned' },
  /** Which way difficulty moved to reach this question. */
  shift: { type: String, enum: ['up', 'hold', 'down'], default: 'hold' },
  /** The resume or job detail that prompted the question. */
  basis: { type: String, default: '' },
  askedAt: { type: Date, default: null },
});

const answerSchema = new Schema(
  {
    questionId: { type: Schema.Types.ObjectId, required: true },
    text: { type: String, default: '' },
    skipped: { type: Boolean, default: false },
    source: { type: String, enum: ['text', 'voice'], default: 'text' },
    seconds: { type: Number, default: 0 },
    submittedAt: { type: Date, default: Date.now },
  },
  sub,
);

const starPart = new Schema({ status: { type: String, enum: ['clear', 'partial', 'missing'] }, note: String }, sub);
const evaluationSchema = new Schema(
  {
    questionId: { type: Schema.Types.ObjectId, required: true },
    /** 'demo' marks sample feedback that did not come from reading the answer. */
    engine: { type: String, required: true },
    score: { type: Number, required: true, min: 1, max: 10 },
    criteria: {
      type: new Schema(
        { relevance: Number, correctness: Number, clarity: Number, depth: Number, communication: Number, examples: Number },
        sub,
      ),
      required: true,
    },
    wentWell: [String],
    missing: [String],
    improve: [String],
    suggestions: [String],
    strongerAnswer: { type: String, default: '' },
    star: {
      type: new Schema({ situation: starPart, task: starPart, action: starPart, result: starPart }, sub),
      default: null,
    },
    /** Notes pinned to exact phrases of the answer. */
    annotations: {
      type: [new Schema({ quote: String, tone: { type: String, enum: ['strong', 'weak'] }, note: String }, sub)],
      default: [],
    },
    createdAt: { type: Date, default: Date.now },
  },
  sub,
);

const reportSchema = new Schema(
  {
    engine: { type: String, required: true },
    summary: String,
    strengths: [String],
    weaknesses: [String],
    missingSkills: [String],
    topics: [String],
    plan: [new Schema({ title: String, detail: String, when: String }, sub)],
  },
  sub,
);

const interviewSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume', default: null },
    jobDescriptionId: { type: Schema.Types.ObjectId, ref: 'JobDescription', default: null },
    targetRole: { type: String, required: true },
    company: { type: String, default: '' },
    experienceLevel: { type: String, enum: EXPERIENCE_LEVELS, required: true },
    interviewType: { type: String, enum: INTERVIEW_TYPES, required: true },
    difficulty: { type: String, enum: DIFFICULTIES, required: true },
    duration: { type: Number, required: true },
    feedbackMode: { type: String, enum: ['immediate', 'end'], default: 'immediate' },
    focusSkills: { type: [String], default: [] },
    /** Demo interviews carry sample feedback and are left out of every statistic. */
    demo: { type: Boolean, default: false },
    status: { type: String, enum: ['ready', 'in_progress', 'completed'], default: 'ready' },
    questions: { type: [questionSchema], default: [] },
    currentIndex: { type: Number, default: 0 },
    answers: { type: [answerSchema], default: [] },
    evaluations: { type: [evaluationSchema], default: [] },
    overallScore: { type: Number, default: null },
    report: { type: reportSchema, default: null },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
interviewSchema.index({ userId: 1, createdAt: -1 });
interviewSchema.index({ userId: 1, status: 1, completedAt: -1 });
interviewSchema.index({ userId: 1, overallScore: -1 });

export type InterviewData = InferSchemaType<typeof interviewSchema>;
export type InterviewDoc = HydratedDocument<InterviewData>;
export type Question = InterviewDoc['questions'][number];
export type Answer = InterviewDoc['answers'][number];
export type Evaluation = InterviewDoc['evaluations'][number];
export const Interview = model('Interview', interviewSchema);
