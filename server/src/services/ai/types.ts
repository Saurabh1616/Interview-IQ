export interface GenerateRequest {
  system: string;
  prompt: string;
  maxTokens: number;
  signal: AbortSignal;
}

/** Everything the app needs from a model vendor. Add a vendor by implementing this. */
export interface AIProvider {
  readonly id: 'gemini' | 'groq';
  readonly model: string;
  /** Returns the raw response text, which is expected to be one JSON object. */
  generate(req: GenerateRequest): Promise<string>;
  embed?(texts: string[], purpose: 'document' | 'query', signal: AbortSignal): Promise<number[][]>;
}

export type AIErrorKind = 'timeout' | 'rate_limit' | 'quota' | 'auth' | 'provider' | 'blocked' | 'empty' | 'invalid';

export class AIError extends Error {
  constructor(
    public kind: AIErrorKind,
    message: string,
  ) {
    super(message);
  }
  /** Worth trying the same request again shortly. */
  get transient() {
    return this.kind === 'timeout' || this.kind === 'rate_limit' || this.kind === 'provider' || this.kind === 'empty';
  }
}

/** Turns an HTTP failure into an AIError without echoing vendor payloads to users. */
export function errorFromStatus(status: number, body: string): AIError {
  if (status === 429) {
    return /per ?day|daily|quota/i.test(body) && !/per ?minute/i.test(body)
      ? new AIError('quota', 'The AI provider quota is used up.')
      : new AIError('rate_limit', 'The AI provider is rate limiting requests.');
  }
  if (status === 401 || status === 403 || /api[_ ]key[_ ](not valid|invalid)|API_KEY_INVALID/i.test(body)) {
    return new AIError('auth', 'The AI provider rejected the API key.');
  }
  if (status === 408 || status === 504) return new AIError('timeout', 'The AI provider timed out.');
  if (status >= 500) return new AIError('provider', `The AI provider returned ${status}.`);
  return new AIError('invalid', `The AI provider rejected the request (${status}).`);
}
