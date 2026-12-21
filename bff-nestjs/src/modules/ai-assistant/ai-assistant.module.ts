import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AuthModule } from '../auth/auth.module';
import { AiAssistantController } from './controllers/ai-assistant.controller';
import { ConversationService } from './services/conversation.service';
import { ExtractionService } from './services/extraction.service';
import { ProposalService } from './services/proposal.service';
import { ConfirmationService } from './services/confirmation.service';
import { ConversationStore } from './store/conversation-store';
import { LlmProviderFactory } from './adapters/llm/llm-provider.factory';
import { CoreProfileAdapter } from './adapters/core/core-profile.adapter';

/**
 * HU-014 - Modulo aislado del asistente conversacional IA.
 *
 * Orquesta la conversacion, la extraccion estructurada mediante un adapter LLM
 * desacoplado, la validacion con JSON Schema versionado y el catalogo DER, la
 * confirmacion individual de propuestas y el envio final y explicito al Core
 * (Spring Boot) unicamente de los datos CONFIRMED.
 *
 * No accede directamente a PostgreSQL. Se comunica con Core mediante HTTP
 * interno con Idempotency-Key y X-Internal-API-Key.
 *
 * Reutiliza el mecanismo JWT existente (JwtAuthGuard de AuthModule) para
 * proteger todos los endpoints. Importa AuthModule para disponer del guard y
 * JwtModule para que el guard resuelva JwtService en este ambito.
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
  controllers: [AiAssistantController],
  providers: [
    ConversationStore,
    LlmProviderFactory,
    ConversationService,
    ExtractionService,
    ProposalService,
    ConfirmationService,
    CoreProfileAdapter,
  ],
  exports: [ConversationService, ConfirmationService],
})
export class AiAssistantModule {}
