/**
 * Configuración por entorno (desarrollo).
 *
 * - `apiBaseUrl`: URL pública del BFF NestJS. Debe terminar en `/api/v1`.
 *   El puerto 3000 coincide con el valor por defecto del BFF
 *   (`process.env.PORT || 3000` en su `main.ts`), pero NO es definitivo:
 *   hay que confirmarlo por entorno (dev/staging/prod) con el equipo BFF
 *   y cambiarlo aquí — nunca en los componentes.
 * - `authMode`: 'demo' = autenticación ficticia en memoria (sin red).
 *   'bff' = modo preparado para el BFF; hoy NO se activa porque el
 *   contrato OpenAPI de autenticación aún no está publicado.
 * Sin secretos: el frontend no contiene credenciales ni API keys.
 */
import { AppEnvironment } from './environment.interface';

export type { AppEnvironment };

export const environment: AppEnvironment = {
  production: false,
  apiBaseUrl: 'http://localhost:3000/api/v1',
  authMode: 'demo',
};
