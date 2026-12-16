import { AppEnvironment } from './environment.interface';

/**
 * Configuración de producción. Reemplaza a `environment.ts` vía
 * `fileReplacements` en angular.json (configuración production).
 *
 * `apiBaseUrl` relativa `/api/v1`: el despliegue debe resolver el BFF
 * NestJS en el mismo origen (proxy/red) o cambiar esta URL por el dominio
 * público HTTPS del BFF cuando se confirme el entorno. Sin secretos aquí.
 * `authMode` seguirá en 'demo' hasta que exista contrato OpenAPI aprobado.
 */
export const environment: AppEnvironment = {
  production: true,
  apiBaseUrl: '/api/v1',
  authMode: 'demo',
};
