# ADR-0002: Estrategia de sesión y revocación HU-004

- **Estado:** Aceptado
- **Fecha:** 2026-12-19
- **Historia relacionada:** `HU-004`
- **Responsables:** Equipo EvolvIA

## Contexto

HU-004 cubre registro, login, logout y renovación de sesión para visitantes; el
BFF expone los endpoints públicos y el Core ejecuta las operaciones de identidad
y persiste usuarios y refresh tokens.

La estrategia debe permitir iniciar sesión, renovar sesiones, cerrar sesión y
limitar intentos de autenticación sin exponer información sensible o mensajes
internos del Core al cliente.

## Decisión

Adoptar una sesión híbrida basada en un access token JWT de corta duración y
refresh tokens opacos administrados por el Core.

### Access token

- El BFF firma los access tokens con JWT HS256.
- El access token expira a los 15 minutos.
- El payload incluye `sub` (identificador de usuario) y `role`.
- El acceso vertical se decide a partir de `req.user.role`, proveniente del JWT
  ya verificado.

El access token no se almacena ni se revoca de forma explícita durante el logout.

### Refresh token

- El Core genera refresh tokens mediante `SecureRandom`.
- El valor utiliza 32 bytes aleatorios y se codifica con Base64 URL-safe sin
  relleno.
- En la base de datos solo se guarda el SHA-256 del token, en hexadecimal.
- El refresh token expira a los 7 días por defecto.
- El plazo de expiración es configurable mediante
  `evolvia.refresh-token-expiration-days`.

### Emisión y rotación

- El login genera y almacena un refresh token.
- Cada refresh válido revoca el refresh token usado y emite uno nuevo.
- Si se intenta reutilizar un refresh token ya revocado, el Core revoca todas las
  sesiones del usuario.
- Un refresh expirado se rechaza.
- Un usuario desactivado no puede iniciar sesión ni renovar; al detectar un
  usuario desactivado durante refresh, el Core revoca sus refresh tokens.

### Logout

- El logout toma el `userId` del payload JWT y no lo acepta como fuente de
  autoridad desde el cuerpo.
- El Core revoca el refresh token únicamente si pertenece al usuario indicado por
  el JWT.
- El access token no se revoca y sigue válido hasta su expiración natural, con un
  máximo de 15 minutos.

### Protecciones

- Los endpoints `/internal/**` del Core exigen la cabecera `X-Internal-API-Key`.
  La clave se compara en tiempo constante y el Core no arranca si está vacía.
- El BFF aplica un rate limit estricto de 5 solicitudes por minuto a registro,
  login y refresh.
- El contador de rate limit se mantiene en memoria y sirve correctamente con una
  sola instancia del BFF.
- Los mensajes de autenticación son genéricos y no permiten identificar si un
  email existe. El 409 de registro sigue permitiendo esa deducción por la
  respuesta específica de conflicto.
- Los roles públicos que puede solicitar el registro son únicamente `ATLETA` y
  `ENTRENADOR`; si no se informa role, el registro se realiza como `ATLETA`.
- Los errores se normalizan en el BFF y no se exponen mensajes originales del
  Core ni stack traces.
- El logging HTTP no registra cuerpos de petición ni cabeceras. El filtro global
  tampoco registra los cuerpos de errores que puedan contener credenciales o
  tokens.

## No implementado en el MVP

- **Lista de revocación de access tokens:** no se implementó. Se acepta la
  ventana máxima de 15 minutos tras logout, cambio de rol o desactivación. Puede
  añadirse si se requiere revocación inmediata.

## Consecuencias

### Positivas

- El access token permite validar solicitudes protegidas en el BFF sin consultar
  el Core en cada petición.
- El refresh token almacenado no contiene el valor entregado al cliente.
- La rotación y la detección de reutilización permiten invalidar sesiones ante
  posible reutilización de un token revocado.
- Los mensajes genéricos reducen la exposición de motivos internos de login.

### Costos y limitaciones

- El 409 del registro permite deducir que el email existe.
- No hay confirmación de email ni recuperación de contraseña en el MVP.
- El contador de rate limit en memoria debe pasar a almacenamiento compartido si
  se despliega más de una instancia del BFF.
- Un cambio de rol o la desactivación de un usuario no invalida inmediatamente
  los access tokens emitidos anteriormente; el cambio se refleja en el access
  token al expirar, como máximo a los 15 minutos.
- El access token sigue aceptándose después de logout hasta su expiración natural,
  como máximo 15 minutos.
