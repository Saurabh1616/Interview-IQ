import { AIError, errorFromStatus, type AIProvider, type GenerateRequest } from './types.js';

export class GroqProvider implements AIProvider {
  readonly id = 'groq' as const;
  constructor(
    private apiKey: string,
    readonly model: string,
  ) {}

  async generate(req: GenerateRequest): Promise<string> {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${this.apiKey}` },
      signal: req.signal,
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: 'system', content: req.system },
          { role: 'user', content: req.prompt },
        ],
        response_format: { type: 'json_object' },
        max_completion_tokens: req.maxTokens + 2048,
        ...(this.model.includes('gpt-oss') && { reasoning_effort: 'low' }),
      }),
    });
    const text = await res.text();
    if (!res.ok) throw errorFromStatus(res.status, text);
    let out: string | undefined;
    try {
      out = (JSON.parse(text) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content;
    } catch {
      throw new AIError('provider', 'The AI provider returned an unreadable response.');
    }
    if (!out?.trim()) throw new AIError('empty', 'The AI provider returned an empty response.');
    return out;
  }
}
