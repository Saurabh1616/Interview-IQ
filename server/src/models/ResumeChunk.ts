import { Schema, model } from 'mongoose';

/** Passages of a resume used to ground questions and feedback. */
const chunkSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true },
  resumeId: { type: Schema.Types.ObjectId, required: true, index: true },
  order: { type: Number, required: true },
  text: { type: String, required: true },
  embedding: { type: [Number], default: undefined },
});
export const ResumeChunk = model('ResumeChunk', chunkSchema);
