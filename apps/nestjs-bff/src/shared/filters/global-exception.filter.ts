import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const req = http.getRequest();
    const known = exception instanceof HttpException;
    const status = known ? exception.getStatus() : 500;
    const body = known ? exception.getResponse() : 'Error interno';
    const message = typeof body === 'string' ? body : (body as { message?: unknown }).message;

    // Solo el nombre del error: el objeto de Axios incluye el cuerpo con la contraseña.
    if (!known) this.logger.error(`${req.correlationId} ${(exception as Error)?.name}`);

    http.getResponse().status(status).json({
      statusCode: status,
      message,
      path: req.path,
      correlationId: req.correlationId,
      timestamp: new Date().toISOString(),
    });
  }
}
