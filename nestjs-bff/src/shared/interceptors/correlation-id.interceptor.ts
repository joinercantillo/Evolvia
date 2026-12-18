import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { randomUUID } from 'crypto';

@Injectable()
export class CorrelationIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const http = context.switchToHttp();
    const req = http.getRequest();
    const received = req.headers['x-correlation-id'];
    req.correlationId = typeof received === 'string' && /^[\w-]{1,64}$/.test(received) ? received : randomUUID();
    http.getResponse().setHeader('x-correlation-id', req.correlationId);
    return next.handle();
  }
}