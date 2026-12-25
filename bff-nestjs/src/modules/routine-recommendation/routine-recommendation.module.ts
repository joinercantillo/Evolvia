import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RoutineRecommendationController } from './routine-recommendation.controller';
import { RoutineRecommendationService } from './routine-recommendation.service';
import { CoreRoutineAdapter } from './adapters/core/core-routine.adapter';
import { StructuredLlmFactory } from './adapters/llm/structured-llm.factory';
import { RoutineRecommendationValidator } from './validators/routine-recommendation.validator';

/**
 * HU-016 — Módulo independiente de recomendación de rutina con LLM + Structured Outputs.
 *
 * Arquitectura: Angular → NestJS (este módulo) → Spring Boot Core → PostgreSQL.
 * - NestJS orquesta, obtiene contexto del Core, invoca al LLM con Structured Outputs,
 *   valida esquema + allowlist y remite la propuesta al Core.
 * - No accede a PostgreSQL ni crea persistencia paralela; no aprueba nada por su cuenta.
 * - Reutiliza la config/provider de HU-014 (LLM_PROVIDER/LLM_MODEL/LLM_API_KEY/LLM_TIMEOUT_MS).
 * - Endpoints pendientes de Core (POST/GET /recommendations, PATCH /decision) están aislados
 *   en CoreRoutineAdapter y documentados como dependencia pendiente de implementación Core.
 */
@Module({
  imports: [
    AuthModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { algorithm: 'HS256', expiresIn: '15m' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    HttpModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        baseURL: config.getOrThrow<string>('CORE_URL'),
        timeout: Number(config.get('CORE_TIMEOUT_MS') ?? 5000),
        headers: {
          'X-Internal-API-Key': config.getOrThrow<string>('CORE_INTERNAL_API_KEY'),
          'Content-Type': 'application/json',
        },
      }),
    }),
  ],
  controllers: [RoutineRecommendationController],
  providers: [
    CoreRoutineAdapter,
    StructuredLlmFactory,
    RoutineRecommendationValidator,
    RoutineRecommendationService,
  ],
})
export class RoutineRecommendationModule {}
