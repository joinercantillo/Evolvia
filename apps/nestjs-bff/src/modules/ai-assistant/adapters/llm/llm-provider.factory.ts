import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LlmProviderInterface } from '../../interfaces/llm-provider.interface';
import { GeminiAdapter } from './gemini.adapter';
import { MockLlmAdapter } from './mock-llm.adapter';

export type LlmProviderName = 'gemini' | 'mock';

@Injectable()
export class LlmProviderFactory {
  constructor(private readonly config: ConfigService) {}

  create(): LlmProviderInterface {
    const provider = (this.config.get('LLM_PROVIDER') ?? 'mock') as LlmProviderName;
    const model = (this.config.get('LLM_MODEL') ?? 'gemini-2.5-flash-lite') as string;
    const apiKey = this.config.get('LLM_API_KEY') as string | undefined;
    const baseUrl = this.config.get('LLM_BASE_URL') as string | undefined;
    const timeoutMs = Number(this.config.get('LLM_TIMEOUT_MS') ?? 30000);

    switch (provider) {
      case 'gemini':
        return new GeminiAdapter({ model, apiKey, baseUrl, timeoutMs });
      case 'mock':
      default:
        return new MockLlmAdapter({ model, timeoutMs });
    }
  }
}
