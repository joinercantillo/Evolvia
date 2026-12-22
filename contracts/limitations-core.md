# HU-007: contrato interno BFF - Core (limitaciones, contraindicaciones y allowlist)

Todas las peticiones al Core requieren:

- `X-Internal-API-Key`: clave compartida entre BFF y Core (si falta o es inválida responde `401`).
- `X-Actor-User-Id`: ID numérico del usuario autenticado extraído del JWT (`sub`) por el BFF.
- `X-Actor-Role`: rol del usuario autenticado (`ATLETA`, `ENTRENADOR` o `ADMIN`) extraído del JWT por el BFF.

> El BFF nunca se conecta a PostgreSQL ni puede modificar, filtrar de vuelta o saltarse la `allowlist` calculada por el Core.

---

## Endpoints internos (`/internal/...`)

| Método y Ruta | Roles permitidos | Cuerpo / Query | Respuesta OK | Errores |
|---|---|---|---|---|
| `POST /internal/users/{userId}/limitations` | `ATLETA` (solo propio), `ADMIN` | `{ bodyZone, description?, severity, reportDate? }` | `201` Limitación creada + `invalidatedRecommendations` + `disclaimer` | `400`, `401`, `403`, `404` |
| `GET /internal/users/{userId}/limitations` | `ATLETA` (solo propio), `ENTRENADOR`, `ADMIN` | Query opcional: `status` (`ACTIVA` \| `RESUELTA` \| `ALL`, defecto `ALL`) | `200` `{ userId, disclaimer, items: [...] }` | `400`, `401`, `403`, `404` |
| `PATCH /internal/users/{userId}/limitations/{limitationId}` | `ATLETA` (solo propio), `ADMIN` | `{ bodyZone?, description?, severity?, status?, reportDate? }` (al menos 1 campo) | `200` Limitación actualizada + `invalidatedRecommendations` + `disclaimer` | `400`, `401`, `403`, `404` |
| `GET /internal/users/{userId}/safe-exercises` | `ATLETA` (solo propio), `ENTRENADOR`, `ADMIN` | Sin cuerpo | `200` Resultado determinista con `rulesVersion`, `allowedExercises`, `blockedExercises` y `disclaimer` | `401`, `403`, `404` |
| `POST /internal/contraindications` | `ENTRENADOR`, `ADMIN` | `{ exerciseId, limitationId, reason }` | `201` `{ id, exerciseId, limitationId, reason }` | `400`, `401`, `403`, `404`, `409` |
| `GET /internal/contraindications` | `ENTRENADOR`, `ADMIN` | Query opcional: `limitationId`, `exerciseId` | `200` `{ items: [{ id, exerciseId, limitationId, reason }] }` | `400`, `401`, `403` |

---

## Detalle de DTOs

### 1. Crear limitación (`POST /internal/users/{userId}/limitations`)

**Request**
```json
{
  "bodyZone": "rodilla izquierda",
  "description": "Molestia al flexionar bajo impacto",
  "severity": "MODERADA",
  "reportDate": "2026-03-01"
}
```
- `bodyZone`: obligatorio, texto no vacío (2–100 caracteres).
- `description`: opcional, texto hasta 1000 caracteres.
- `severity`: obligatorio; valores permitidos: `LEVE`, `MODERADA`, `SEVERA`.
- `reportDate`: opcional (`YYYY-MM-DD`); si se omite usa la fecha actual; se rechazan fechas futuras (`400`).

**Response (`201`)**
```json
{
  "id": 10,
  "userId": 1,
  "bodyZone": "rodilla izquierda",
  "description": "Molestia al flexionar bajo impacto",
  "severity": "MODERADA",
  "status": "ACTIVA",
  "reportDate": "2026-03-01",
  "updatedAt": "2026-03-01T15:30:00Z",
  "invalidatedRecommendations": 1,
  "disclaimer": "La información registrada es autodeclarada y no constituye diagnóstico ni tratamiento médico."
}
```

### 2. Actualizar limitación (`PATCH /internal/users/{userId}/limitations/{limitationId}`)

**Request**
```json
{
  "severity": "SEVERA",
  "status": "ACTIVA",
  "description": "Dolor agudo al apoyar"
}
```
- Todos los campos son opcionales, pero debe enviarse al menos uno (`400` si el cuerpo viene vacío).
- `status`: valores permitidos `ACTIVA` o `RESUELTA`.
- Al cambiar `bodyZone`, `severity` o `status`, el Core reevalúa la allowlist del usuario e invalida las `recomendacion_ia` que dejen de ser seguras.

**Response (`200`)**: misma estructura que creación.

### 3. Allowlist determinista de ejercicios seguros (`GET /internal/users/{userId}/safe-exercises`)

**Response (`200`)**
```json
{
  "userId": 1,
  "rulesVersion": "1.0.0",
  "evaluatedAt": "2026-03-01T15:35:00Z",
  "disclaimer": "La información registrada es autodeclarada y no constituye diagnóstico ni tratamiento médico.",
  "activeLimitationsCount": 1,
  "allowedExercises": [
    {
      "exerciseId": 1,
      "name": "Puente de glúteo",
      "muscleGroup": "gluteos",
      "difficultyLevel": "PRINCIPIANTE"
    }
  ],
  "blockedExercises": [
    {
      "exerciseId": 2,
      "name": "Sentadilla con salto",
      "muscleGroup": "piernas",
      "difficultyLevel": "AVANZADO",
      "reasons": [
        {
          "code": "EXPLICIT_CONTRAINDICATION",
          "limitationId": 1,
          "message": "Alto impacto articular contraindicado para molestia en rodilla izquierda"
        }
      ]
    }
  ]
}
```

Códigos de bloqueo deterministas (`reasons[].code`):
- `EXPLICIT_CONTRAINDICATION`: existe un registro en `contraindicacion` entre el ejercicio y una limitación activa del usuario.
- `SEVERITY_ZONE_RULE`: regla determinista versionada que bloquea un ejercicio por compatibilidad de zona corporal / grupo muscular / severidad o dificultad (p. ej., severidad `SEVERA` bloqueando ejercicios de la zona afectada o de dificultad `AVANZADO`).
- `INSUFFICIENT_EXERCISE_DATA`: principio *fail-closed* cuando el ejercicio carece de metadatos mínimos (`grupo_muscular` o `nivel_dificultad` vacíos o desconocidos) para evaluarlo con seguridad.
- `UNCLASSIFIED_LIMITATION_FAIL_CLOSED`: principio *fail-closed* cuando existe una limitación activa cuya zona corporal o severidad no puede clasificarse con las reglas deterministas; en ese caso el ejercicio no se asume seguro y se excluye explicando el motivo.

### 4. Contraindicaciones (`POST /internal/contraindications` y `GET /internal/contraindications`)

**Request (`POST`)**
```json
{
  "exerciseId": 2,
  "limitationId": 1,
  "reason": "Alto impacto articular contraindicado para molestia en rodilla izquierda"
}
```
- Valida que `exerciseId` y `limitationId` existan (`404` si no existen).
- Rechaza duplicados para el mismo par `(exerciseId, limitationId)` con `409`.
- Al crear una contraindicación sobre una limitación activa, el Core invalida las `recomendacion_ia` del usuario dueño de esa limitación cuyo ejercicio quede bloqueado.

---

## Mapeo de endpoints públicos en BFF (`/api/v1/...`)

| Endpoint público BFF | Guards BFF | Endpoint interno Core |
|---|---|---|
| `POST /api/v1/limitations` | `JwtAuthGuard`, `RolesGuard(ATLETA, ADMIN)` | `POST /internal/users/{req.user.sub}/limitations` |
| `GET /api/v1/limitations` | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | `GET /internal/users/{req.user.sub}/limitations` |
| `PATCH /api/v1/limitations/:id` | `JwtAuthGuard`, `RolesGuard(ATLETA, ADMIN)` | `PATCH /internal/users/{req.user.sub}/limitations/{id}` |
| `GET /api/v1/limitations/safe-exercises` | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | `GET /internal/users/{req.user.sub}/safe-exercises` |
| `POST /api/v1/contraindications` | `JwtAuthGuard`, `RolesGuard(ENTRENADOR, ADMIN)` | `POST /internal/contraindications` |
| `GET /api/v1/contraindications` | `JwtAuthGuard`, `RolesGuard(ENTRENADOR, ADMIN)` | `GET /internal/contraindications` |

---

## Responsabilidades del Core

- Validar `X-Internal-API-Key` y que `X-Actor-User-Id` y `X-Actor-Role` estén presentes y sean válidos.
- Validar propiedad del recurso: un `ATLETA` nunca puede leer ni modificar limitaciones ni allowlist de otro `userId` (`403`).
- Incluir en todas las respuestas de limitaciones y allowlist el aviso explícito de que los datos son autodeclarados y no constituyen diagnóstico ni tratamiento médico.
- Aplicar reglas deterministas versionadas y el principio *fail-closed* (nunca asumir que un ejercicio es seguro ante datos insuficientes).
- Invalidar automáticamente las `recomendacion_ia` del usuario cuyo ejercicio deje de pertenecer a la allowlist al crear/actualizar una limitación o agregar una contraindicación.
- Registrar auditoría de toda operación de lectura/escritura sobre limitaciones, contraindicaciones y evaluación de allowlist sin exponer PII ni descripciones clínicas en claro en los logs.
