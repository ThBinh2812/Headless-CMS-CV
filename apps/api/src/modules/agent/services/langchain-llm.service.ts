import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { ChatOpenAI } from '@langchain/openai';

@Injectable()
export class LangChainLlmService {
  private readonly logger = new Logger(LangChainLlmService.name);

  constructor(private readonly config: ConfigService) {}

  getProviderInfo() {
    const baseURL =
      this.config.get<string>('LLM_BASE_URL') ||
      'https://generativelanguage.googleapis.com/v1beta/openai/';
    const model = this.config.get<string>('LLM_MODEL') || 'gemini-2.5-flash';
    const apiKey = this.config.get<string>('LLM_API_KEY') || '';
    return {
      engine: 'langchain',
      configured: Boolean(apiKey),
      baseURL,
      model,
    };
  }

  isConfigured(): boolean {
    return Boolean(this.config.get<string>('LLM_API_KEY'));
  }

  /**
   * Preserves Gemini 2.5/3.x `extra_content.google.thought_signature` across
   * multi-turn OpenAI-compatible tool-calling loops where `@langchain/openai`
   * strips provider-specific fields on `AIMessage.tool_calls`.
   */
  private createThoughtSignatureAwareFetch(): typeof fetch {
    const signatureByToolCallId = new Map<string, any>();

    return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      let nextInit = init;

      if (init?.body && typeof init.body === 'string') {
        try {
          const payload = JSON.parse(init.body);
          let mutated = false;

          if (Array.isArray(payload.messages)) {
            for (const msg of payload.messages) {
              if (msg?.role === 'assistant' && Array.isArray(msg.tool_calls)) {
                for (const tc of msg.tool_calls) {
                  if (!tc.extra_content) {
                    const saved = tc.id ? signatureByToolCallId.get(tc.id) : undefined;
                    tc.extra_content = saved || {
                      google: { thought_signature: 'skip_thought_signature_validator' },
                    };
                    mutated = true;
                  }
                }
              }
            }
          }

          if (mutated) {
            nextInit = { ...init, body: JSON.stringify(payload) };
          }
        } catch {
          // Leave non-JSON bodies untouched
        }
      }

      const response = await fetch(input, nextInit);

      if (response.ok) {
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          try {
            const data = await response.clone().json();
            const choices = Array.isArray(data?.choices) ? data.choices : [];
            for (const choice of choices) {
              const toolCalls = choice?.message?.tool_calls;
              if (Array.isArray(toolCalls)) {
                for (const tc of toolCalls) {
                  if (tc?.id && tc?.extra_content) {
                    signatureByToolCallId.set(tc.id, tc.extra_content);
                  }
                }
              }
            }
          } catch {
            // Ignore non-JSON or empty bodies
          }
        }
      }

      return response;
    };
  }

  createChatModel(options?: { temperature?: number; maxTokens?: number }): ChatOpenAI {
    const apiKey = this.config.get<string>('LLM_API_KEY') || 'missing-api-key';
    const baseURL =
      this.config.get<string>('LLM_BASE_URL') ||
      'https://generativelanguage.googleapis.com/v1beta/openai/';
    const model = this.config.get<string>('LLM_MODEL') || 'gemini-2.5-flash';

    const isGoogleOpenAiEndpoint = baseURL.toLowerCase().includes('generativelanguage.googleapis.com');

    return new ChatOpenAI({
      model,
      apiKey,
      temperature: options?.temperature ?? 0.25,
      maxTokens: options?.maxTokens,
      maxRetries: 1,
      configuration: {
        baseURL,
        ...(isGoogleOpenAiEndpoint ? { fetch: this.createThoughtSignatureAwareFetch() } : {}),
      },
    });
  }

  async invokeJson<T = any>(
    systemPrompt: string,
    userPrompt: string,
    signal?: AbortSignal,
  ): Promise<T> {
    if (signal?.aborted) {
      throw new Error('Request aborted by client');
    }

    const llm = this.createChatModel({ temperature: 0.25 });
    const response = await llm.invoke(
      [new SystemMessage(systemPrompt), new HumanMessage(userPrompt)],
      signal ? { signal } : undefined,
    );

    const rawText = this.extractMessageText(response.content);
    const cleaned = this.stripJsonFences(rawText);

    try {
      return JSON.parse(cleaned) as T;
    } catch (err) {
      this.logger.error(`LangChain LLM returned non-JSON: ${cleaned.slice(0, 300)}`);
      throw new Error(`Không thể đọc dữ liệu JSON từ AI: ${(err as Error).message}`);
    }
  }

  extractMessageText(content: unknown): string {
    if (typeof content === 'string') return content.trim();
    if (Array.isArray(content)) {
      return content
        .map((part: any) => {
          if (typeof part === 'string') return part;
          if (part?.type === 'text' && typeof part.text === 'string') return part.text;
          return '';
        })
        .join('\n')
        .trim();
    }
    return String(content ?? '').trim();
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
