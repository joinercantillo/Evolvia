import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule, setupApp } from './app.module';
import { EnvConfig } from './config/env.config';
import { setupSwagger } from './config/swagger.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  setupApp(app);
  const config = app.get<ConfigService<EnvConfig, true>>(ConfigService);
  app.enableCors({ origin: config.get('corsOrigin', { infer: true }) });
  setupSwagger(app);
  await app.listen(config.get('port', { infer: true }));
}
void bootstrap();