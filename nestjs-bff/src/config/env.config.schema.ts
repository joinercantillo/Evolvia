import { z } from 'zod';

export const envValidationSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z.url(),
  CORE_URL: z.url(),
  CORE_INTERNAL_API_KEY: z.string().min(1),
  CORE_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(900),
});
