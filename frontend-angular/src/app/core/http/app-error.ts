import { HttpErrorResponse } from '@angular/common/http';

/**
 * Error homogéneo para toda la capa HTTP del frontend.
 *
 * Se construye desde el código de estado, SIN copiar el cuerpo del servidor:
 * no se muestran stack traces ni detalles internos, y los mensajes no revelan
 * si un email está registrado. El formato de error oficial del BFF aún no
 * está publicado en OpenAPI, por eso no se asume ninguna forma concreta.
 */
export type AppErrorKind =
  | 'bad-request'
  | 'unauthorized'
  | 'forbidden'
  | 'not-found'
  | 'conflict'
  | 'too-many-requests'
  | 'server'
  | 'network'
  | 'pending-contract'
  | 'unknown';

export class AppError extends Error {
  constructor(
    public readonly kind: AppErrorKind,
    public readonly status: number | null,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

const FRIENDLY_MESSAGES: Record<AppErrorKind, string> = {
  'bad-request': 'Algunos datos no son válidos. Revísalos e inténtalo de nuevo.',
  unauthorized: 'Tu sesión no es válida o las credenciales no coinciden.',
  forbidden: 'No tienes permiso para realizar esta acción.',
  'not-found': 'No encontramos lo que buscas.',
  conflict: 'No pudimos completar la operación con esos datos. Inténtalo de nuevo.',
  'too-many-requests': 'Demasiadas solicitudes. Espera un momento y vuelve a intentarlo.',
  server: 'Algo salió mal en el servidor. Inténtalo de nuevo en unos minutos.',
  network: 'No se pudo contactar con el servidor. Revisa tu conexión.',
  'pending-contract': 'La integración con el BFF aún no está disponible (falta el contrato OpenAPI).',
  unknown: 'Ocurrió un error inesperado. Inténtalo de nuevo.',
};

function kindFromStatus(status: number): AppErrorKind {
  switch (status) {
    case 400: return 'bad-request';
    case 401: return 'unauthorized';
    case 403: return 'forbidden';
    case 404: return 'not-found';
    case 409: return 'conflict';
    case 429: return 'too-many-requests';
    default: return status >= 500 ? 'server' : 'unknown';
  }
}

/** Traduce cualquier error HTTP/de red a AppError (idempotente). */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof HttpErrorResponse) {
    // status 0 = fallo de red/CORS/DNS (no llegó respuesta del servidor)
    const kind = error.status === 0 ? 'network' : kindFromStatus(error.status);
    return new AppError(kind, error.status === 0 ? null : error.status, FRIENDLY_MESSAGES[kind]);
  }
  return new AppError('unknown', null, FRIENDLY_MESSAGES.unknown);
}
