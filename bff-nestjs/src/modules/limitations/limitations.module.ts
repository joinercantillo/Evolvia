import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { ContraindicationsController, LimitationsController } from './limitations.controller';
import { LimitationsService } from './limitations.service';

@Module({
  imports: [
    AuthModule,
    HttpModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        baseURL: config.getOrThrow<string>('CORE_URL'),
        timeout: 5000,
        headers: { 'X-Internal-API-Key': config.getOrThrow<string>('CORE_INTERNAL_API_KEY') },
      }),
    }),
  ],
  controllers: [LimitationsController, ContraindicationsController],
  providers: [LimitationsService],
})
export class LimitationsModule {}
