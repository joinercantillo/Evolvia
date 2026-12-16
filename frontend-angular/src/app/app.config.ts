import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withInMemoryScrolling, withViewTransitions } from '@angular/router';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { AUTH_SERVICE } from './core/auth/auth.port';
import { BffAuthService } from './core/auth/bff-auth.service';
import { DemoAuthService } from './core/auth/demo-auth.service';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { httpErrorInterceptor } from './core/interceptors/http-error.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // SPA + View Transitions (skipInitialTransition) — ver informe HU-004/SPA.
    provideRouter(
      routes,
      withViewTransitions({ skipInitialTransition: true }),
      withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }),
    ),
    // Capa HTTP hacia el BFF: interceptor de token (solo API) + errores centrales.
    provideHttpClient(withInterceptors([authInterceptor, httpErrorInterceptor])),
    // Modo de autenticación elegido SOLO por configuración (environment.authMode):
    // 'demo' (actual, sin backend) o 'bff' (preparado, pendiente de contrato).
    // Los componentes no saben qué implementación hay detrás del token.
    {
      provide: AUTH_SERVICE,
      useFactory: () => (environment.authMode === 'bff' ? inject(BffAuthService) : inject(DemoAuthService)),
    },
  ],
};
