# EVOLVIA — Frontend Angular

SPA en **Angular 22.3** (componentes standalone, TypeScript estricto,
formularios reactivos, Angular Router con View Transitions) para la
plataforma de entrenamiento EVOLVIA. Incluye Home pública, Login,
Register y Dashboard de demostración con diseño Liquid Glass.

> **Aún no hay autenticación real.** La app funciona en **modo demo**
> (en memoria, sin backend) y está **arquitectónicamente preparada**
> para el BFF NestJS de la arquitectura oficial (Angular → BFF `/api/v1`
> → Spring Boot Core → PostgreSQL). Angular *nunca* habla con Spring
> Boot ni con PostgreSQL directamente.

## Ejecutar

```bash
npm install
npm start        # desarrollo: http://localhost:4200
npm run build    # producción (usa environment.production.ts vía fileReplacements)
```

No hay tests unitarios configurados en el scaffold (sin runner/lint);
la verificación habitual es `npm run build` + prueba manual en navegador.

## Rutas (SPA)

| Ruta | Vista | Protección |
|---|---|---|
| `/` | Home pública | — |
| `/login` | Inicio de sesión | `guestGuard` (si hay sesión → dashboard) |
| `/register` | Registro | `guestGuard` |
| `/dashboard` | Dashboard demo (datos ficticios) | `authGuard` (sin sesión → login) |

Navegación 100 % SPA (`routerLink`, sin recargas), atrás/adelante del
navegador operativos, `routerLinkActive` en la barra superior y
transiciones entre rutas con la **View Transitions API**
(`withViewTransitions`, solo `transform`/`opacity`; en navegadores sin
soporte se navega sin animación; `prefers-reduced-motion` las apaga).

## Modo demo (actual)

- Cuenta rápida: `demo@evolvia.demo` + contraseña de 8+ caracteres.
- También puedes **registrarte** (nombre, email válido, contraseña con
  mayúscula/minúscula/número, confirmación y fecha de nacimiento) y
  entrar con ese email en la misma pestaña.
- Todo vive **solo en memoria**: la contraseña nunca se guarda (ni
  `localStorage`, ni archivos). Al recargar, la sesión demo se pierde.
- Recuperación de contraseña: solo interfaz visual (pendiente del BFF).

## Estructura de carpetas

```text
src/
├── environments/            Configuración por entorno (ver abajo)
└── app/
    ├── app.config.ts        Router + View Transitions + HttpClient + interceptors
    ├── app.routes.ts        Definición de rutas y guards
    ├── core/
    │   ├── auth/            Puerto AuthPort + implementaciones + token store
    │   │   ├── auth.port.ts            Contrato (login/register/sesión/logout)
    │   │   ├── demo-auth.service.ts    Modo demo (en memoria, sin red)
    │   │   ├── bff-auth.service.ts     Modo BFF preparado (sin llamadas aún)
    │   │   └── session-token.store.ts  Token en memoria (estrategia pendiente)
    │   ├── guards/          authGuard / guestGuard (solo navegación frontend)
    │   ├── interceptors/    auth (token solo a la API) + errores HTTP centrales
    │   ├── http/            ApiClient (URL base /api/v1) + AppError (mensajes seguros)
    │   └── models/          Modelos TEMPORALES (no DTOs oficiales, ver contrato pendiente)
    ├── shared/              Componentes reutilizables (top-bar, password-field) y validadores
    └── features/            home/ · auth/login|register/ · dashboard/ (datos demo separados)
```

Separación de responsabilidades: los **componentes** solo conocen el
puerto `AuthPort`; la **comunicación HTTP** vive en `core/http`; el
**estado de sesión** en los servicios de `core/auth`; la **configuración**
en `environments/`. Ninguna vista usa `HttpClient` directamente.

## Configuración del BFF (`apiBaseUrl`)

- Desarrollo: `src/environments/environment.ts`
  → `apiBaseUrl: 'http://localhost:3000/api/v1'`, `authMode: 'demo'`.
  El puerto 3000 coincide con el valor por defecto actual del BFF
  (`PORT || 3000` en su arranque), pero **debe confirmarse por entorno**
  con el equipo NestJS y cambiarse solo en este archivo.
- Producción: `environment.production.ts` (sustituye al anterior vía
  `fileReplacements` en `angular.json`) → `apiBaseUrl: '/api/v1'`
  (mismo origen; ajustar al dominio HTTPS del BFF al desplegar).
- **Sin secretos** en el frontend (nada de API keys en variables).

## Guards e interceptors

- **Guards** (`authGuard`, `guestGuard`): leen `AUTH_SERVICE.isAuthenticated()`
  del puerto, sea cual sea la implementación. Son control de navegación
  del frontend; la autorización real la hará el BFF.
- **`authInterceptor`**: adjunta `Authorization: Bearer <token>` *solo*
  si hay token en `SessionTokenStore` **y** la petición va a
  `environment.apiBaseUrl`. Nunca a dominios externos. En modo demo no
  hay token: no altera ninguna petición.
- **`httpErrorInterceptor`**: convierte todo error HTTP en `AppError`
  (ver abajo) y limpia el token en memoria ante un 401 de la API.
  No navega ni registra datos sensibles.

## Errores (`AppError`)

Mapeo central por código de estado, con mensajes amigables en español
y **sin copiar el cuerpo del servidor**: 400 datos inválidos ·
401 sesión/credenciales no válidas (mensaje genérico, no revela si el
email existe) · 403 sin permiso · 404 no encontrado · 409 conflicto ·
429 demasiadas solicitudes · 500 error de servidor · sin respuesta →
error de red. Como el formato oficial de error aún no está en OpenAPI,
solo se usa el código HTTP, no campos concretos de la respuesta.

## Activar el modo BFF (cuando exista contrato)

1. Publicar el contrato OpenAPI de autenticación del BFF (ver siguiente
   sección) y confirmar `apiBaseUrl` real por entorno.
2. Ajustar los modelos temporales a los esquemas exactos del contrato.
3. Completar `BffAuthService` usando `ApiClient` (login/register y, si
   el contrato los define, renovación/revocación) y guardar el token
   según la estrategia aprobada en `SessionTokenStore`.
4. Poner `authMode: 'bff'` en el environment. **Nada más hay que tocar**:
   componentes, guards y navegación ya dependen solo del puerto.

## Contratos pendientes del equipo NestJS (bloqueante)

A fecha de esta preparación **no existe OpenAPI publicado ni módulo de
auth en el BFF** (solo andamiaje JWT interno). Para integrar se necesita:

1. Endpoints de autenticación bajo `/api/v1`: rutas, métodos, códigos y DTOs.
2. Esquema de respuesta de sesión: usuario actual y forma de la credencial.
3. **Estrategia de token**: ¿cookie httpOnly segura o Bearer token?
   vigencia, renovación (refresh) y revocación/logout en servidor.
4. Formato oficial de errores (para mapear mensajes exactos si se desea).
5. Confirmación del prefijo global `/api/v1` y de CORS hacia este origen.
6. URL base pública por entorno (dev/staging/prod) y puerto real.

Sin esto, `BffAuthService.login/register` devuelven el error
`pending-contract` **sin realizar ninguna petición** (no se han inventado
rutas). Lo mismo aplica a refresh/logout/revocación: no se asumen.

## Limitaciones conocidas

- Autenticación demo sin persistencia ni seguridad real (por diseño).
- Sin tests automatizados configurados en el scaffold.
- Fotografías externas (Unsplash) con fondo/gradiente de respaldo si no cargan.
- Dashboard con datos ficticios; las funcionalidades de producto llegan
  en sus propias HU, consumiendo siempre el BFF.
