import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../utils/errors.js';
import { GeminiProvider } from './gemini.js';
import { GroqProvider } from './groq.js';
import { AIError, type AIErrorKind, type AIProvider } from './types.js';

const ATTEMPT_TIMEOUT_MS = 40_000;
/** Shorter limit when another model is waiting to take over. */
const TIMEOUT_WITH_BACKUP_MS = 15_000;
/** How long a model that just failed is tried last instead of in its usual place. */
const COOLDOWN_MS = 10 * 60_000;
const RETRY_DELAY_MS = env.isTest ? 5 : 1500;

/** Providers in the order they should be tried. Empty means demo mode. */
function configuredProviders(): AIProvider[] {
  if (env.AI_PROVIDER === 'demo') return [];
  const gemini = env.GEMINI_API_KEY
    ? [...new Set([env.GEMINI_MODEL, env.GEMINI_FALLBACK_MODEL])]
        .filter(Boolean)
        .map((m) => new GeminiProvider(env.GEMINI_API_KEY!, m, env.GEMINI_EMBEDDING_MODEL))
    : [];
  const groq = env.GROQ_API_KEY ? [new GroqProvider(env.GROQ_API_KEY, env.GROQ_MODEL)] : [];
  return env.AI_PROVIDER === 'groq' ? [...groq, ...gemini] : [...gemini, ...groq];
}

let providers = configuredProviders();
const coolingUntil = new Map<AIProvider, number>();

/** Usual order, except that models which failed recently go to the back. */
function currentOrder(): AIProvider[] {
  const cooling = (p: AIProvider) => (coolingUntil.get(p) ?? 0) > Date.now();
  return [...providers.filter((p) => !cooling(p)), ...providers.filter(cooling)];
}

/** Lets tests supply a scripted provider. */
export const setProviders = (next: AIProvider[]) => {
  providers = next;
  coolingUntil.clear();
};

export const aiConfigured = () => providers.length > 0;
export const aiInfo = () => ({
  configured: aiConfigured(),
  provider: providers[0]?.id ?? null,
  model: providers[0]?.model ?? null,
});

const USER_MESSAGE: Record<AIErrorKind, string> = {
  timeout: 'The AI took too long to respond. Try again in a moment.',
  rate_limit: 'The AI is handling too many requests right now. Wait a minute, then try again.',
  quota: "Today's AI quota is used up. It resets daily, or you can switch to another key.",
  auth: 'The AI key was rejected. Check GEMINI_API_KEY or GROQ_API_KEY on the server.',
  provider: 'The AI service is having trouble. Try again in a moment.',
  blocked: 'The AI declined to process this text. Try rephrasing it.',
  empty: 'The AI returned nothing. Try again.',
  invalid: 'The AI returned something we could not use. Try again.',
};
export const toAppError = (e: AIError) => new AppError(e.kind === 'rate_limit' || e.kind === 'quota' ? 429 : 502, `ai_${e.kind}`, USER_MESSAGE[e.kind]);

function parseJson(raw: string): unknown {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('No JSON object in the response.');
  return JSON.parse(raw.slice(start, end + 1));
}

export interface Prompt {
  name: string;
  system: string;
  user: string;
  maxTokens: number;
}

async function attempt<T>(provider: AIProvider, prompt: Prompt, schema: z.ZodType<T>, timeoutMs: number, correction = ''): Promise<T> {
  let raw: string;
  try {
    raw = await provider.generate({
      system: prompt.system,
      prompt: prompt.user + correction,
      maxTokens: prompt.maxTokens,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    if (e instanceof AIError) throw e;
    const name = (e as Error).name;
    if (name === 'TimeoutError' || name === 'AbortError') throw new AIError('timeout', 'The AI request timed out.');
    throw new AIError('provider', 'Could not reach the AI provider.');
  }

  let problem: string;
  try {
    const result = schema.safeParse(parseJson(raw));
    if (result.success) return result.data;
    problem = z.prettifyError(result.error).slice(0, 600);
  } catch (e) {
    problem = (e as Error).message;
  }
  if (correction) throw new AIError('invalid', problem);
  // One chance to fix its own output before moving on.
  return attempt(provider, prompt, schema, timeoutMs, `\n\nYour previous reply was rejected: ${problem}\nReply again with only the corrected JSON object.`);
}

/**
 * Runs a prompt and returns output validated against `schema`. Walks the
 * provider list, then makes one more pass if every failure was transient.
 */
export async function generateStructured<T>(prompt: Prompt, schema: z.ZodType<T>): Promise<{ data: T; engine: string }> {
  let last = new AIError('provider', 'No AI provider is configured.');
  for (let pass = 0; pass < 2; pass++) {
    const order = currentOrder();
    for (const [i, provider] of order.entries()) {
      const started = Date.now();
      try {
        const data = await attempt(provider, prompt, schema, i < order.length - 1 ? TIMEOUT_WITH_BACKUP_MS : ATTEMPT_TIMEOUT_MS);
        coolingUntil.delete(provider);
        logger.info({ prompt: prompt.name, model: provider.model, ms: Date.now() - started }, 'AI call');
        return { data, engine: provider.id };
      } catch (e) {
        if (!(e instanceof AIError)) throw e;
        logger.warn({ prompt: prompt.name, model: provider.model, kind: e.kind, ms: Date.now() - started }, 'AI call failed');
        if (e.transient || e.kind === 'quota') coolingUntil.set(provider, Date.now() + COOLDOWN_MS);
        last = e;
      }
    }
    if (!last.transient) break;
    if (pass === 0) await sleep(RETRY_DELAY_MS);
  }
  throw last;
}

export async function embedTexts(texts: string[], purpose: 'document' | 'query'): Promise<number[][] | null> {
  const provider = providers.find((p) => p.embed);
  if (!provider?.embed || !texts.length) return null;
  try {
    return await provider.embed(texts, purpose, AbortSignal.timeout(15_000));
  } catch (e) {
    logger.warn({ err: (e as Error).message }, 'Embedding failed, using keyword retrieval');
    return null;
  }
}

export { AIError };
