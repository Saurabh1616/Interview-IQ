import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

const sub = { _id: false } as const;
const resumeSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    filename: { type: String, required: true },
    size: { type: Number, required: true },
    pageCount: { type: Number, default: 1 },
    extractedText: { type: String, required: true },
    headline: { type: String, default: '' },
    summary: { type: String, default: '' },
    skills: { type: [String], default: [] },
    experience: {
      type: [new Schema({ title: String, organization: String, period: String, highlights: [String] }, sub)],
      default: [],
    },
    education: { type: [new Schema({ degree: String, institution: String, period: String }, sub)], default: [] },
    projects: { type: [new Schema({ name: String, description: String, technologies: [String] }, sub)], default: [] },
    /** How the profile fields were produced: by an AI model or by keyword rules. */
    analysisSource: { type: String, enum: ['ai', 'keywords'], required: true },
    storageDriver: { type: String, enum: ['gridfs', 'cloudinary'], required: true },
    storagePath: { type: String, required: true },
  },
  { timestamps: true },
);
resumeSchema.index({ userId: 1, createdAt: -1 });

export type ResumeData = InferSchemaType<typeof resumeSchema>;
export type ResumeDoc = HydratedDocument<ResumeData>;
export const Resume = model('Resume', resumeSchema);
