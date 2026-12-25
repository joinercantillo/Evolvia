import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  StructuredLlmProviderInterface,
} from '../../interfaces/structured-llm-provider.interface';
import { GeminiStructuredAdapter } from './gemini-structured.adapter';
import { MockStructuredAdapter } from './mock-structured.adapter';

export type StructuredLlmProviderName = 'gemini' | 'mock';

/**
 * Factory para el adapter de Structured Outputs de HU-016.
 * Reutiliza las mismas variables de entorno que HU-014 (LLM_PROVIDER, LLM_MODEL,
 * LLM_API_KEY, LLM_BASE_URL, LLM_TIMEOUT_MS) para que el proveedor pueda
 * cambiarse sin reescribir la lógica de generación.
 */
@Injectable()
export class StructuredLlmFactory {
  constructor(private readonly config: ConfigService) {}

  create(): StructuredLlmProviderInterface {
    const provider = (this.config.get('LLM_PROVIDER') ?? 'mock') as StructuredLlmProviderName;
    const model = (this.config.get('LLM_MODEL') ?? 'gemini-2.5-flash-lite') as string;
    const apiKey = this.config.get('LLM_API_KEY') as string | undefined;
    const baseUrl = this.config.get('LLM_BASE_URL') as string | undefined;
    const timeoutMs = Number(this.config.get('LLM_TIMEOUT_MS') ?? 30000);

    switch (provider) {
      case 'gemini':
        return new GeminiStructuredAdapter({ model, apiKey, baseUrl, timeoutMs });
      case 'mock':
      default:
        return new MockStructuredAdapter({ model, timeoutMs });
    }
  }
}
