/** Forma de la configuración de entorno (ver environment.ts). */
export interface AppEnvironment {
  production: boolean;
  /** URL pública del BFF NestJS; debe terminar en `/api/v1`. Sin secretos. */
  apiBaseUrl: string;
  /** 'demo' = sin backend (actual). 'bff' = preparado, pendiente de contrato. */
  authMode: 'demo' | 'bff';
}
