import { z } from 'zod';

export const envValidationSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z.url(),
  CORE_URL: z.url(),
  CORE_INTERNAL_API_KEY: z.string().min(1),
  CORE_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(900),
  // --- HU-014: Asistente conversacional IA ---
  LLM_PROVIDER: z.enum(['gemini', 'mock']).default('mock'),
  LLM_API_KEY: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().min(1).optional(),
  ),
  LLM_MODEL: z.string().min(1).default('gemini-2.5-flash-lite'),
  LLM_BASE_URL: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().url().optional(),
  ),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
  AI_ASSISTANT_TTL_MINUTES: z.coerce.number().int().positive().default(60),
  AI_ASSISTANT_MAX_MESSAGE_CHARS: z.coerce.number().int().positive().default(2000),
  AI_ASSISTANT_MAX_MESSAGES: z.coerce.number().int().positive().default(200),
  AI_ASSISTANT_MAX_PROPOSALS: z.coerce.number().int().positive().default(50),
});
