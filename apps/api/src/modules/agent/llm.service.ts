import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);

  constructor(private readonly config: ConfigService) {}

  getProviderInfo() {
    const baseURL = this.config.get<string>('LLM_BASE_URL') || 'https://api.openai.com/v1';
    const model = this.config.get<string>('LLM_MODEL') || 'gpt-4o-mini';
    const apiKey = this.config.get<string>('LLM_API_KEY') || '';
    return {
      configured: Boolean(apiKey),
      baseURL,
      model,
    };
  }

  isConfigured(): boolean {
    return Boolean(this.config.get<string>('LLM_API_KEY'));
  }

  private getClient(): OpenAI {
    const apiKey = this.config.get<string>('LLM_API_KEY') || '';
    const baseURL =
      this.config.get<string>('LLM_BASE_URL') ||
      'https://generativelanguage.googleapis.com/v1beta/openai/';
    return new OpenAI({ apiKey, baseURL });
  }

  async completeJson<T = any>(
    systemPrompt: string,
    userPrompt: string,
    signal?: AbortSignal,
  ): Promise<T> {
    if (signal?.aborted) {
      throw new Error('Request aborted by client');
    }

    const client = this.getClient();
    const model = this.config.get<string>('LLM_MODEL') || 'gemini-2.5-flash';

    const completion = await client.chat.completions.create(
      {
        model,
        temperature: 0.3,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      },
      signal ? { signal } : undefined,
    );

    const raw = completion.choices[0]?.message?.content?.trim() || '{}';
    const cleaned = this.stripJsonFences(raw);
    try {
      return JSON.parse(cleaned) as T;
    } catch (err) {
      this.logger.error(`LLM returned non-JSON: ${cleaned.slice(0, 300)}`);
      throw new Error(`LLM output JSON parse failed: ${(err as Error).message}`);
    }
  }

  private stripJsonFences(raw: string): string {
    const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(raw);
    if (fenced) return fenced[1].trim();
    const firstBrace = raw.indexOf('{');
    const lastBrace = raw.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return raw.slice(firstBrace, lastBrace + 1);
    }
    return raw;
  }
}
