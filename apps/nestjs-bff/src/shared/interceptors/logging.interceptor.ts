import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { finalize } from 'rxjs';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler) {
    const req = context.switchToHttp().getRequest();
    const start = Date.now();
    // Nunca registrar cuerpo ni cabeceras: contienen contraseñas y tokens.
    return next
      .handle()
      .pipe(finalize(() => this.logger.log(`${req.correlationId} ${req.method} ${req.path} ${Date.now() - start}ms`)));
  }
}
