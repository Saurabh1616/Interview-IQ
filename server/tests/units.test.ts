import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeminiProvider } from '../src/services/ai/gemini.js';
import { errorFromStatus } from '../src/services/ai/types.js';
import { demoQuestions } from '../src/services/demo.js';
import { chunkText, rankByKeywords } from '../src/services/retrieval.service.js';
import { difficultyShift, nextLevel, weightedScore } from '../src/services/scoring.js';
import { detectSkills } from '../src/utils/skills.js';
import { findVerbatim } from '../src/utils/text.js';

describe('skill detection', () => {
  it('tells similar names apart', () => {
    expect(detectSkills('JavaScript and React Native')).toEqual(['JavaScript', 'React Native']);
    expect(detectSkills('Java, C++ and C#.')).toEqual(['Java', 'C++', 'C#']);
    expect(detectSkills('GitHub profile. I excel at trust and express myself swiftly.')).toEqual([]);
  });
});
describe('scoring', () => {
  it('weights correctness for technical answers and ignores it when absent', () => {
    const c = { relevance: 8, correctness: 2, clarity: 8, depth: 8, communication: 8, examples: 8 };
    expect(weightedScore(c, 'technical')).toBe(5.9);
    expect(weightedScore({ ...c, correctness: null }, 'behavioral')).toBe(8);
  });
  it('moves difficulty within bounds', () => {
    expect(difficultyShift({ skipped: false, score: 8 })).toBe('up');
    expect(difficultyShift({ skipped: false, score: 6 })).toBe('hold');
    expect(difficultyShift({ skipped: true, score: null })).toBe('down');
    expect(nextLevel(5, 'up')).toBe(5);
    expect(nextLevel(1, 'down')).toBe(1);
  });
});
describe('text matching', () => {
  it('finds quotes despite case, spacing and quote style, and nothing else', () => {
    expect(findVerbatim("So I didn’t\n  use Redis", "i didn't use redis.")).toBe('I didn’t\n  use Redis');
    expect(findVerbatim('I used Redis', 'I used Kafka')).toBeNull();
  });
  it('ranks the passage that shares terms first', () => {
    const chunks = chunkText(`${'Gardening and cooking. '.repeat(30)}\n${'Kafka consumers at scale. '.repeat(25)}`).map((text, order) => ({ text, order }));
    expect(rankByKeywords(chunks, 'how did you scale kafka')[0]!.text).toContain('Kafka');
  });
});
describe('demo questions', () => {
  it('returns distinct questions and never leaves a placeholder', () => {
    for (const type of ['technical', 'behavioral', 'hr', 'system_design', 'mixed'] as const) {
      const qs = demoQuestions({ type, count: 8, skills: [], project: '', role: 'Analyst', avoid: [] });
      expect(qs).toHaveLength(8);
      expect(qs.map((q) => q.text).join()).not.toContain('{');
      expect(new Set(qs.map((q) => q.text)).size).toBe(8);
    }
  });
});
describe('Gemini adapter', () => {
  afterEach(() => vi.unstubAllGlobals());
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
  const req = { system: 's', prompt: 'p', maxTokens: 100, signal: AbortSignal.timeout(1000) };

  it('keeps the key in a header, skips thought parts, and copes with models without thinking levels', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(reply(400, { error: { message: 'thinking level is not supported' } }))
      .mockResolvedValueOnce(reply(200, { candidates: [{ content: { parts: [{ text: 'hmm', thought: true }, { text: '{"a":1}' }] } }] }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await new GeminiProvider('secret', 'm', 'e').generate(req)).toBe('{"a":1}');
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).not.toContain('secret');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('secret');
    expect(init.body).not.toContain('thinkingLevel');
  });
  it('classifies failures', () => {
    expect(errorFromStatus(429, 'Requests per day exceeded').kind).toBe('quota');
    expect(errorFromStatus(429, 'slow down').kind).toBe('rate_limit');
    expect(errorFromStatus(400, 'API key not valid').kind).toBe('auth');
    expect(errorFromStatus(503, '').transient).toBe(true);
  });
});
