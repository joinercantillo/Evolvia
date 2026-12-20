# HU-004: contrato interno BFF - Core (propuesta, por acordar)

Todas las peticiones son `POST` con la cabecera `X-Internal-API-Key`.

| Ruta | Cuerpo | Respuesta OK | Errores |
|---|---|---|---|
| `/internal/auth/register` | `name`, `email`, `password`, `birthDate?`, `role?` (`ATLETA` o `ENTRENADOR`; omitido usa `ATLETA`; `ADMIN` responde 400) | 201 `{ id }` | 400, 409 email duplicado |
| `/internal/auth/login` | `email`, `password` | 200 `{ userId: string, role, refreshToken }` | 401 (mismo para email o clave incorrectos) |
| `/internal/auth/refresh` | `refreshToken` | 200 `{ userId: string, role, refreshToken }` | 401 |
| `/internal/auth/logout` | `userId: string`, `refreshToken` | 204 | 401 |

## Responsabilidades del Core

- Validar la API key.
- Guardar la contraseña con hash (BCrypt).
- Normalizar el email y garantizar que sea único.
- Rechazar fechas de nacimiento futuras.
- Guardar el refresh token hasheado, con expiración; rotarlo en cada refresh.
- En logout, revocar solo si el token pertenece a `userId`.
