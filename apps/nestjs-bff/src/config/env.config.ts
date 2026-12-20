import { envValidationSchema } from './env.config.schema';

export const envConfig = () => {
  const env = envValidationSchema.parse(process.env);
  return {
    port: env.PORT,
    corsOrigin: env.CORS_ORIGIN,
    core: { url: env.CORE_URL, apiKey: env.CORE_INTERNAL_API_KEY, timeoutMs: env.CORE_TIMEOUT_MS },
    jwt: { secret: env.JWT_SECRET, expiresInSeconds: env.JWT_EXPIRES_IN_SECONDS },
    // HU-014: configuración del asistente conversacional y proveedor LLM.
    llm: {
      provider: env.LLM_PROVIDER,
      apiKey: env.LLM_API_KEY,
      model: env.LLM_MODEL,
      baseUrl: env.LLM_BASE_URL,
      timeoutMs: env.LLM_TIMEOUT_MS,
    },
    aiAssistant: {
      ttlMinutes: env.AI_ASSISTANT_TTL_MINUTES,
      maxMessageChars: env.AI_ASSISTANT_MAX_MESSAGE_CHARS,
      maxMessages: env.AI_ASSISTANT_MAX_MESSAGES,
      maxProposals: env.AI_ASSISTANT_MAX_PROPOSALS,
    },
  };
};

export type EnvConfig = ReturnType<typeof envConfig>;
