import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AuthModule } from '../auth/auth.module';
import { EmergencyController } from './emergency.controller';
import { EmergencyService } from './emergency.service';
import { EmergencyOrchestrator } from './emergency.orchestrator';
import { EmergencyGateway } from './emergency.gateway';

/**
 * HU-020 — Módulo de emergencias (dolor y emergencia durante el entrenamiento).
 *
 * Orquesta el reporte de dolor/emergencia, la persistencia en Core Spring Boot,
 * y la entrega de alertas WebSocket al entrenador autorizado.
 *
 * No accede directamente a PostgreSQL. Toda la persistencia se delega a Core
 * mediante adaptador HTTP con X-Internal-API-Key.
 *
 * Reutiliza el mecanismo JWT existente (JwtAuthGuard, RolesGuard de AuthModule).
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
  controllers: [EmergencyController],
  providers: [EmergencyService, EmergencyOrchestrator, EmergencyGateway],
  exports: [EmergencyService, EmergencyOrchestrator],
})
export class EmergencyModule {}
