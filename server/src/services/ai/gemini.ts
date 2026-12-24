import { AIError, errorFromStatus, type AIProvider, type GenerateRequest } from './types.js';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
}

export class GeminiProvider implements AIProvider {
  readonly id = 'gemini' as const;
  private sendThinkingLevel = true;

  constructor(
    private apiKey: string,
    readonly model: string,
    private embeddingModel: string,
  ) {}

  private post(path: string, body: unknown, signal: AbortSignal) {
    return fetch(`${BASE}/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey },
      body: JSON.stringify(body),
      signal,
    });
  }

  async generate(req: GenerateRequest): Promise<string> {
    const body = () => ({
      systemInstruction: { parts: [{ text: req.system }] },
      contents: [{ role: 'user', parts: [{ text: req.prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        // Thinking tokens count against this limit, so leave headroom above the JSON itself.
        maxOutputTokens: req.maxTokens + 4096,
        ...(this.sendThinkingLevel && { thinkingConfig: { thinkingLevel: 'low' } }),
      },
    });

    let res = await this.post(`${this.model}:generateContent`, body(), req.signal);
    let text = await res.text();
    if (res.status === 400 && this.sendThinkingLevel && /thinking/i.test(text)) {
      // GEMINI_MODEL may point at a model without thinking levels.
      this.sendThinkingLevel = false;
      res = await this.post(`${this.model}:generateContent`, body(), req.signal);
      text = await res.text();
    }
    if (!res.ok) throw errorFromStatus(res.status, text);

    let data: GeminiResponse;
    try {
      data = JSON.parse(text) as GeminiResponse;
    } catch {
      throw new AIError('provider', 'The AI provider returned an unreadable response.');
    }
    if (data.promptFeedback?.blockReason) throw new AIError('blocked', 'The AI provider declined this content.');
    const out = (data.candidates?.[0]?.content?.parts ?? [])
      .filter((p) => !p.thought)
      .map((p) => p.text ?? '')
      .join('');
    if (!out.trim()) {
      const reason = data.candidates?.[0]?.finishReason;
      if (reason && ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'RECITATION'].includes(reason)) {
        throw new AIError('blocked', 'The AI provider declined this content.');
      }
      throw new AIError('empty', 'The AI provider returned an empty response.');
    }
    return out;
  }

  async embed(texts: string[], purpose: 'document' | 'query', signal: AbortSignal): Promise<number[][]> {
    const res = await this.post(
      `${this.embeddingModel}:batchEmbedContents`,
      {
        requests: texts.map((t) => ({
          model: `models/${this.embeddingModel}`,
          content: { parts: [{ text: purpose === 'query' ? `task: search result | query: ${t}` : `title: resume | text: ${t}` }] },
          outputDimensionality: 768,
        })),
      },
      signal,
    );
    const text = await res.text();
    if (!res.ok) throw errorFromStatus(res.status, text);
    const vectors = (JSON.parse(text) as { embeddings?: { values: number[] }[] }).embeddings?.map((e) => e.values) ?? [];
    if (vectors.length !== texts.length) throw new AIError('invalid', 'Unexpected embedding response.');
    return vectors;
  }
}
