import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import { EXPERIENCE_LEVELS, INTERVIEW_TYPES } from '../utils/domain.js';

const analysisSchema = new Schema(
  {
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume' },
    resumeName: String,
    source: { type: String, enum: ['ai', 'keywords'], required: true },
    /** 0-100, or null when the posting names too few recognisable skills to compare. */
    score: { type: Number, default: null },
    summary: String,
    matchingSkills: [String],
    missingSkills: [String],
    relevantExperience: [String],
    topics: [String],
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);
const jobSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    company: { type: String, default: '' },
    description: { type: String, required: true },
    experienceLevel: { type: String, enum: EXPERIENCE_LEVELS, required: true },
    interviewType: { type: String, enum: INTERVIEW_TYPES, required: true },
    requirements: { type: [String], default: [] },
    analysis: { type: analysisSchema, default: null },
  },
  { timestamps: true },
);
jobSchema.index({ userId: 1, createdAt: -1 });

export type JobDoc = HydratedDocument<InferSchemaType<typeof jobSchema>>;
export const JobDescription = model('JobDescription', jobSchema);
