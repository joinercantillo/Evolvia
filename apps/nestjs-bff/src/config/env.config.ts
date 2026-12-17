import { envValidationSchema } from './env.config.schema';

export const envConfig = () => {
  const env = envValidationSchema.parse(process.env);
  return {
    port: env.PORT,
    corsOrigin: env.CORS_ORIGIN,
    core: { url: env.CORE_URL, apiKey: env.CORE_INTERNAL_API_KEY, timeoutMs: env.CORE_TIMEOUT_MS },
    jwt: { secret: env.JWT_SECRET, expiresInSeconds: env.JWT_EXPIRES_IN_SECONDS },
  };
};

export type EnvConfig = ReturnType<typeof envConfig>;
