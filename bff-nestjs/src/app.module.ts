import { INestApplication, Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { envConfig } from './config/env.config';
import { envValidationSchema } from './config/env.config.schema';
import { AuthModule } from './modules/auth/auth.module';
import { AiAssistantModule } from './modules/ai-assistant/ai-assistant.module';
import { LimitationsModule } from './modules/limitations/limitations.module';
import { MeasurementsModule } from './modules/measurements/measurements.module';
import { ProfileModule } from './modules/profile/profile.module';
import { PrivacyModule } from './modules/privacy/privacy.module';
import { EmergencyModule } from './modules/emergency/emergency.module';
import { ExercisesModule } from './modules/exercises/exercises.module';
import { ProgramsModule } from './modules/programs/programs.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { RoutineRecommendationModule } from './modules/routine-recommendation/routine-recommendation.module';
import { GlobalExceptionFilter } from './shared/filters/global-exception.filter';
import { CorrelationIdInterceptor } from './shared/interceptors/correlation-id.interceptor';
import { LoggingInterceptor } from './shared/interceptors/logging.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [envConfig],
      // Si falta una variable o es inválida, la app no arranca.
      validate: (env) => ({ ...env, ...envValidationSchema.parse(env) }),
    }),
    AuthModule,
    AiAssistantModule,
    LimitationsModule,
    MeasurementsModule,
    ProfileModule,
    PrivacyModule,
    EmergencyModule,
    ExercisesModule,
    ProgramsModule,
    DashboardModule,
    RoutineRecommendationModule,
  ],
})
export class AppModule {}

// Compartido por main.ts y las pruebas para que ambos usen la misma configuración.
export function setupApp(app: INestApplication) {
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalInterceptors(new CorrelationIdInterceptor(), new LoggingInterceptor());
  app.useGlobalFilters(new GlobalExceptionFilter());
}