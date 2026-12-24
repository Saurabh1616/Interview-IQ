import mongoose, { type Types } from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ResumeChunk } from '../models/ResumeChunk.js';
import { tokenize } from '../utils/text.js';
import { embedTexts } from './ai/index.js';

const TARGET = 600;

/** Splits on line boundaries into passages of roughly 600 characters. */
export function chunkText(text: string): string[] {
  const chunks: string[] = [];
  let current = '';
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    for (const piece of line.match(new RegExp(`.{1,${TARGET}}(?:\\s|$)|.{1,${TARGET}}`, 'g')) ?? []) {
      if (current && current.length + piece.length > TARGET) {
        chunks.push(current);
        current = '';
      }
      current += (current ? '\n' : '') + piece.trim();
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export async function indexResume(userId: Types.ObjectId, resumeId: Types.ObjectId, text: string): Promise<void> {
  const chunks = chunkText(text).slice(0, 60);
  const vectors = await embedTexts(chunks, 'document');
  await ResumeChunk.deleteMany({ resumeId });
  await ResumeChunk.insertMany(chunks.map((t, order) => ({ userId, resumeId, order, text: t, embedding: vectors?.[order] })));
}

type Chunk = { order: number; text: string; embedding?: number[] | null };

/** BM25 over a single resume's passages. */
export function rankByKeywords(chunks: Chunk[], query: string): Chunk[] {
  const terms = [...new Set(tokenize(query))];
  const docs = chunks.map((c) => tokenize(c.text));
  const avg = docs.reduce((n, d) => n + d.length, 0) / (docs.length || 1);
  const scored = chunks.map((chunk, i) => {
    const doc = docs[i]!;
    let score = 0;
    for (const term of terms) {
      const tf = doc.filter((t) => t === term).length;
      if (!tf) continue;
      const df = docs.filter((d) => d.includes(term)).length;
      const idf = Math.log(1 + (docs.length - df + 0.5) / (df + 0.5));
      score += (idf * tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * doc.length) / avg));
    }
    return { chunk, score };
  });
  return scored.sort((a, b) => b.score - a.score || a.chunk.order - b.chunk.order).map((s) => s.chunk);
}

const dot = (a: number[], b: number[]) => a.reduce((n, x, i) => n + x * (b[i] ?? 0), 0);

/**
 * The resume passages most relevant to `query`, in document order.
 * Uses Atlas Vector Search when ATLAS_VECTOR_INDEX is set, otherwise exact
 * cosine similarity over stored embeddings, otherwise keyword ranking.
 */
export async function retrieveResumeContext(resumeId: Types.ObjectId, query: string, limit = 5): Promise<string> {
  const all: Chunk[] = await ResumeChunk.find({ resumeId }).sort({ order: 1 }).lean();
  if (all.length <= limit) return all.map((c) => c.text).join('\n');

  let ranked: Chunk[] | undefined;
  if (all.every((c) => c.embedding?.length)) {
    const vector = (await embedTexts([query], 'query'))?.[0];
    if (vector && env.ATLAS_VECTOR_INDEX) {
      ranked = await atlasSearch(resumeId, vector, limit);
    }
    if (vector && !ranked) ranked = [...all].sort((a, b) => dot(b.embedding!, vector) - dot(a.embedding!, vector));
  }
  ranked ??= rankByKeywords(all, query);
  return ranked
    .slice(0, limit)
    .sort((a, b) => a.order - b.order)
    .map((c) => c.text)
    .join('\n');
}

async function atlasSearch(resumeId: Types.ObjectId, queryVector: number[], limit: number): Promise<Chunk[] | undefined> {
  try {
    const hits = await ResumeChunk.aggregate<Chunk>([
      {
        $vectorSearch: {
          index: env.ATLAS_VECTOR_INDEX!,
          path: 'embedding',
          queryVector,
          numCandidates: limit * 15,
          limit,
          filter: { resumeId: new mongoose.Types.ObjectId(resumeId) },
        },
      },
      { $project: { order: 1, text: 1 } },
    ]);
    return hits.length ? hits : undefined;
  } catch (e) {
    logger.warn({ err: (e as Error).message }, 'Atlas Vector Search unavailable, comparing embeddings in process');
    return undefined;
  }
}
