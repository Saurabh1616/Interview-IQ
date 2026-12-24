import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import { EXPERIENCE_LEVELS, INTERVIEW_TYPES } from '../utils/domain.js';

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    /** Bumped to invalidate every outstanding access token, e.g. on password reset. */
    tokenVersion: { type: Number, default: 0 },
    currentRole: { type: String, default: '', maxlength: 120 },
    targetRole: { type: String, default: '', maxlength: 120 },
    experienceLevel: { type: String, enum: [...EXPERIENCE_LEVELS, ''], default: '' },
    preferences: { interviewType: { type: String, enum: [...INTERVIEW_TYPES, ''], default: '' } },
    onboardedAt: { type: Date, default: null },
    resetTokenHash: { type: String, select: false },
    resetTokenExpiresAt: { type: Date, select: false },
  },
  { timestamps: true },
);
userSchema.index({ resetTokenHash: 1 }, { sparse: true });

export type UserDoc = HydratedDocument<InferSchemaType<typeof userSchema>>;
export const User = model('User', userSchema);
