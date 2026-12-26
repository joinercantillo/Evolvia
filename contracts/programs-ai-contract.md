# HU-011 / HU-016: Contrato de Programas de Entrenamiento y Recomendación IA (Angular ↔ BFF ↔ Core)

> **Estado:** Borrador oficial para desacoplar el desarrollo en paralelo de **HU-011** (Spring Boot + Angular) y **HU-016** (NestJS + LLM).
> **Esquema JSON de Structured Outputs:** [routine-recommendation.schema.json](schemas/routine-recommendation.schema.json) (`schemaVersion: "1.0.0"`).

---

## 1. Principios no negociables

1. **Angular consume exclusivamente `/api/v1/...` en NestJS.** Nunca llama directamente a Spring Boot ni a PostgreSQL.
2. **Spring Boot es único propietario de PostgreSQL y de las reglas deterministas.** NestJS nunca accede a tablas del Core ni puede ampliar la `allowlist`.
3. **Doble validación (Fail-Closed):**
   - **Antes del LLM:** NestJS solicita la `allowlist` vigente al Core (`GET /internal/users/{userId}/safe-exercises`).
   - **Después del LLM:** NestJS valida el JSON contra `routine-recommendation.schema.json` y rechaza cualquier `exerciseId` fuera de la `allowlist`. Luego envía la propuesta al Core, que **vuelve a validar** `allowlist`, `rulesVersion`, dosificación y limitaciones vigentes antes de persistir.
4. **Human-in-the-Loop:** si el usuario tiene al menos una limitación `ACTIVA` (`activeLimitationsCount > 0`), tanto las recomendaciones IA como los programas generados quedan en `PENDIENTE_VALIDACION` y **no pueden activarse** hasta aprobación de un entrenador certificado.
5. **Fallback seguro:** si el proveedor LLM falla, excede timeout o devuelve salida inválida, NestJS responde error controlado (`503` / `422`) sin inventar rutinas ni bloquear la creación de programas `MANUAL`.

---

## 2. Cabeceras obligatorias en llamadas internas (`BFF → Core`)

Todas las peticiones `/internal/...` requieren:

- `X-Internal-API-Key`: clave compartida BFF ↔ Core (`401` si falta o es inválida).
- `X-Actor-User-Id`: ID numérico del usuario autenticado (`sub` del JWT).
- `X-Actor-Role`: rol del actor (`ATLETA`, `ENTRENADOR` o `ADMIN`).
- `X-Correlation-Id`: UUID de trazabilidad propagado extremo a extremo (sin PII en logs).

---

## 3. Endpoints internos existentes que se REUTILIZAN (no duplicar)

Antes de invocar al LLM en **HU-016**, NestJS consulta en paralelo (`Promise.all`) estos endpoints ya definidos en `contracts/profile-core.md` y `contracts/limitations-core.md`:

| Método y Ruta | Contrato origen | Uso en HU-016 |
|---|---|---|
| `GET /internal/users/{userId}/profile` | [profile-core.md](profile-core.md) | Obtener `physicalProfile` (`nivel_actividad`, `estatura_cm`, `peso_kg`) y `objectives` activos. |
| `GET /internal/users/{userId}/limitations?status=ACTIVA` | [limitations-core.md](limitations-core.md) | Saber qué limitaciones activas existen (`limitacion_id`, `zona_corporal`, `severidad`). |
| `GET /internal/users/{userId}/safe-exercises` | [limitations-core.md](limitations-core.md) | Obtener `rulesVersion`, `activeLimitationsCount` y `allowedExercises` (únicos IDs que puede recibir el LLM). |

> **Regla de minimización:** NestJS **no** envía al LLM `email`, `nombre`, `fecha_nacimiento`, `password_hash` ni descripciones clínicas completas; solo envía objetivo, nivel de actividad, modalidad de equipamiento, días disponibles y la lista de `allowedExercises` (`exerciseId`, `name`, `muscleGroup`, `difficultyLevel`).

---

## 4. Nuevos endpoints internos del Core (`core-springboot`)

### 4.1 Tabla resumen

| Método y Ruta | HU | Roles permitidos | Respuesta OK | Errores |
|---|---|---|---|---|
| `POST /internal/users/{userId}/programs` | HU-011 | `ATLETA` (propio), `ENTRENADOR`, `ADMIN` | `201` `ProgramDetailResponse` | `400`, `401`, `403`, `404`, `409`, `422` |
| `GET /internal/users/{userId}/programs` | HU-011 | `ATLETA` (propio), `ENTRENADOR`, `ADMIN` | `200` `ProgramListResponse` | `401`, `403`, `404` |
| `GET /internal/users/{userId}/programs/{programId}` | HU-011 | `ATLETA` (propio), `ENTRENADOR`, `ADMIN` | `200` `ProgramDetailResponse` | `401`, `403`, `404` |
| `PATCH /internal/users/{userId}/programs/{programId}/activate` | HU-011 | `ATLETA` (propio), `ENTRENADOR`, `ADMIN` | `200` `ProgramDetailResponse` | `401`, `403`, `404`, `409` |
| `POST /internal/users/{userId}/recommendations` | HU-016 | `ATLETA` (propio), `ADMIN` | `201` `RecommendationBatchResponse` | `400`, `401`, `403`, `404`, `409`, `422` |
| `GET /internal/users/{userId}/recommendations` | HU-016 | `ATLETA` (propio), `ENTRENADOR`, `ADMIN` | `200` `RecommendationListResponse` | `401`, `403`, `404` |
| `PATCH /internal/users/{userId}/recommendations/{recommendationId}/decision` | HU-016 / HU-011 | `ATLETA` (si no requiere entrenador), `ENTRENADOR`, `ADMIN` | `200` `RecommendationDecisionResponse` | `400`, `401`, `403`, `404`, `409` |

---

### 4.2 Crear programa (`POST /internal/users/{userId}/programs`) — HU-011

Sirve tanto para el flujo **`MANUAL`** (HU-011 independiente) como para materializar un programa de origen **`IA`** (integración con HU-016).

**Request**
```json
{
  "objectiveId": 20,
  "trainerId": null,
  "name": "Plan Fuerza Progresiva 4 Semanas",
  "startDate": "2026-04-06",
  "endDate": "2026-05-03",
  "origin": "MANUAL",
  "rulesVersion": "1.0.0",
  "weeks": [
    {
      "weekNumber": 1,
      "focus": "Adaptación técnica y control",
      "sessions": [
        {
          "scheduledAt": "2026-04-06T08:00:00Z",
          "durationMin": 45,
          "exercises": [
            {
              "exerciseId": 1,
              "sets": 3,
              "reps": 12,
              "loadKg": 0.0,
              "restSeconds": 60
            }
          ]
        }
      ]
    }
  ]
}
```

**Validaciones obligatorias en Core (transacción `@Transactional`):**
- `objectiveId` existe y pertenece a `userId` (`404` / `403`).
- `origin` solo puede ser `"IA"` o `"MANUAL"` (`400`).
- `endDate` (si se envía) debe ser `>= startDate` (`400`).
- Todo `exerciseId` debe existir en `EJERCICIO` **y** pertenecer a la `allowlist` recalculada en tiempo real por el Core (`422 EXERCISE_NOT_ALLOWED` si falla).
- Si se envía `rulesVersion` y no coincide con la versión vigente o hubo cambio de limitaciones, rechazar con `409 STALE_ALLOWLIST`.
- Validar límites seguros de dosificación: `sets` (`1..10`), `reps` (`1..50`), `loadKg` (`>= 0`, opcional), `restSeconds` (`15..600`), `durationMin` (`10..180`).
- **Estado resultante:**
  - Si `activeLimitationsCount > 0` y `origin == "IA"` → `validationStatus = "PENDIENTE_VALIDACION"`, `requiresTrainerApproval = true`.
  - Si `activeLimitationsCount == 0` → `validationStatus = "BORRADOR"` (listo para revisión y activación por el atleta).

**Response (`201`)**
```json
{
  "id": 101,
  "userId": 1,
  "trainerId": null,
  "objectiveId": 20,
  "name": "Plan Fuerza Progresiva 4 Semanas",
  "startDate": "2026-04-06",
  "endDate": "2026-05-03",
  "origin": "MANUAL",
  "validationStatus": "BORRADOR",
  "requiresTrainerApproval": false,
  "rulesVersion": "1.0.0",
  "disclaimer": "Las recomendaciones de entrenamiento no sustituyen valoración médica ni profesional.",
  "weeks": [
    {
      "id": 201,
      "weekNumber": 1,
      "focus": "Adaptación técnica y control",
      "sessions": [
        {
          "id": 301,
          "scheduledAt": "2026-04-06T08:00:00Z",
          "status": "PLANIFICADA",
          "durationMin": 45,
          "exercises": [
            {
              "detailId": 401,
              "exerciseId": 1,
              "exerciseName": "Puente de glúteo",
              "muscleGroup": "gluteos",
              "difficultyLevel": "PRINCIPIANTE",
              "sets": 3,
              "reps": 12,
              "loadKg": 0.0,
              "restSeconds": 60
            }
          ]
        }
      ]
    }
  ]
}
```

---

### 4.3 Activar programa (`PATCH /internal/users/{userId}/programs/{programId}/activate`) — HU-011

- Permite al atleta activar un programa revisado que esté en `BORRADOR` o `APROBADO`.
- **Bloqueo obligatorio (`409 TRAINER_APPROVAL_REQUIRED`):** si `validationStatus == "PENDIENTE_VALIDACION"` o si el usuario registró nuevas limitaciones que invalidan ejercicios del programa (`409 STALE_ALLOWLIST`).
- Responde `200` con `ProgramDetailResponse` actualizado (`validationStatus: "ACTIVO"`).

---

### 4.4 Postvalidar y persistir recomendación IA (`POST /internal/users/{userId}/recommendations`) — HU-016

NestJS envía a este endpoint la propuesta estructurada que devolvió el LLM **después** de validarla contra `routine-recommendation.schema.json`.

**Request**
```json
{
  "objectiveId": 20,
  "rulesVersion": "1.0.0",
  "limitationIds": [10],
  "aiMetadata": {
    "provider": "gemini",
    "model": "gemini-2.5-flash",
    "schemaVersion": "1.0.0"
  },
  "proposal": {
    "programName": "Plan Adaptado Bajo Impacto — 4 Semanas",
    "weeksCount": 4,
    "confidence": 0.84,
    "rationale": "Se priorizan ejercicios de bajo impacto articular compatibles con la allowlist vigente.",
    "weeks": [
      {
        "weekNumber": 1,
        "focus": "Estabilidad y fuerza base sin impacto",
        "sessions": [
          {
            "dayIndex": 1,
            "durationMin": 40,
            "exercises": [
              {
                "exerciseId": 1,
                "sets": 3,
                "reps": 12,
                "loadKg": 0.0,
                "restSeconds": 60,
                "suggestedAction": "INCLUIR_EN_SESION"
              }
            ]
          }
        ]
      }
    ]
  }
}
```

**Validaciones obligatorias en Core (Fail-Closed):**
1. Recalcula la `allowlist` vigente del usuario; si algún `exerciseId` de `proposal` no está en la allowlist actual, rechaza **toda** la operación (`422 EXERCISE_NOT_ALLOWED`) sin persistir nada.
2. Verifica que `rulesVersion` coincida con el motor vigente y que las limitaciones activas del usuario no hayan cambiado desde el prefiltrado (`409 STALE_ALLOWLIST`).
3. Valida volumen, frecuencia semanal (`1..7`), series, repeticiones y descansos seguros (`422 UNSAFE_DOSAGE`).
4. Persiste en transacción única:
   - Registros en `RECOMENDACION_IA` (`usuario_id`, `limitacion_id` cuando aplique, `ejercicio_id`, `accion_sugerida`, `confianza`, `estado_validacion`, `fecha_generacion`).
   - Borrador del `PROGRAMA_ENTRENAMIENTO` (`origen = "IA"`), `SEMANA_PROGRAMA`, `SESION_ENTRENAMIENTO` y `DETALLE_SESION`.
5. Regla de estado:
   - Si el usuario tiene limitaciones activas → `estado_validacion = "PENDIENTE_VALIDACION"` y `requiresTrainerApproval = true`.
   - Si el usuario **no** tiene limitaciones activas → `estado_validacion = "PENDIENTE_VALIDACION"` a la espera de confirmación del propio atleta (`requiresTrainerApproval = false`).

**Response (`201`)**
```json
{
  "programId": 102,
  "validationStatus": "PENDIENTE_VALIDACION",
  "requiresTrainerApproval": true,
  "rulesVersion": "1.0.0",
  "generatedAt": "2026-04-01T18:20:00Z",
  "aiMetadata": {
    "provider": "gemini",
    "model": "gemini-2.5-flash",
    "schemaVersion": "1.0.0"
  },
  "aiWarning": "Esta propuesta fue generada con asistencia de IA y puede contener errores. No sustituye valoración médica ni de un entrenador certificado.",
  "recommendations": [
    {
      "id": 501,
      "userId": 1,
      "limitationId": 10,
      "exerciseId": 1,
      "suggestedAction": "INCLUIR_EN_SESION (3x12, descanso 60s)",
      "confidence": 0.84,
      "validationStatus": "PENDIENTE_VALIDACION",
      "generatedAt": "2026-04-01T18:20:00Z"
    }
  ],
  "program": {
    "id": 102,
    "name": "Plan Adaptado Bajo Impacto — 4 Semanas",
    "origin": "IA",
    "validationStatus": "PENDIENTE_VALIDACION",
    "weeksCount": 4
  }
}
```

---

### 4.5 Decisión sobre recomendación (`PATCH /internal/users/{userId}/recommendations/{recommendationId}/decision`)

**Request**
```json
{
  "decision": "APROBADA",
  "reason": "Volumen adecuado para rodilla izquierda sin impacto"
}
```
- `decision`: `"APROBADA"` | `"RECHAZADA"`.
- Si el usuario tiene limitaciones activas y el actor tiene rol `ATLETA`, el Core rechaza aprobar (`403 TRAINER_APPROVAL_REQUIRED`); solo un `ENTRENADOR` autorizado (o `ADMIN`) puede aprobarla. El atleta siempre puede rechazarla (`RECHAZADA`) o pedir regeneración.

---

## 5. Endpoints públicos del BFF (`bff-nestjs`, prefijo `/api/v1`)

| Endpoint público BFF | HU | Guards BFF | Comportamiento BFF |
|---|---|---|---|
| `POST /api/v1/programs/manual` | HU-011 | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | Valida DTO y reenvía a `POST /internal/users/{sub}/programs` con `origin: "MANUAL"`. |
| `POST /api/v1/programs/recommendations/generate` | HU-016 | `JwtAuthGuard`, `RolesGuard(ATLETA, ADMIN)` | Orquesta flujo completo: `Promise.all` (perfil + limitaciones + safe-exercises) → prompt cerrado + LLM Structured Outputs → valida JSON Schema + allowlist → `POST /internal/users/{sub}/recommendations`. |
| `GET /api/v1/programs` | HU-011 | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | Passthrough a `GET /internal/users/{sub}/programs`. |
| `GET /api/v1/programs/:id` | HU-011 | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | Passthrough a `GET /internal/users/{sub}/programs/{id}`. |
| `PATCH /api/v1/programs/:id/activate` | HU-011 | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | Passthrough a `PATCH /internal/users/{sub}/programs/{id}/activate`. |
| `GET /api/v1/recommendations` | HU-016 | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | Passthrough a `GET /internal/users/{sub}/recommendations`. |
| `PATCH /api/v1/recommendations/:id/decision` | HU-016 | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | Reenvía decisión a `PATCH /internal/users/{sub}/recommendations/{id}/decision`. |

### Payload público para solicitar generación IA (`POST /api/v1/programs/recommendations/generate`)

```json
{
  "objectiveId": 20,
  "equipmentMode": "CASA_SIN_EQUIPO",
  "daysPerWeek": 3,
  "weeksCount": 4,
  "sessionDurationMin": 45,
  "startDate": "2026-04-06"
}
```

- `equipmentMode`: `"CASA_SIN_EQUIPO"` | `"CASA_CON_EQUIPO"` | `"GIMNASIO"` (parámetro de contexto para el prompt y filtrado; no requiere columna nueva en `PROGRAMA_ENTRENAMIENTO`).
- `daysPerWeek`: entero `1..7`.
- `weeksCount`: entero `1..12`.
- `sessionDurationMin`: entero `15..120`.

---

## 6. Códigos de error estandarizados

| HTTP | Código (`errorCode`) | Cuándo se devuelve |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Campos inválidos, fechas incoherentes (`endDate < startDate`), `origin` desconocido. |
| `401` | `UNAUTHORIZED` | JWT inválido (BFF) o `X-Internal-API-Key` inválida (Core). |
| `403` | `FORBIDDEN` / `TRAINER_APPROVAL_REQUIRED` | Acceso a recurso de otro usuario o intento de atleta de aprobar/activar rutina bloqueada por limitación. |
| `404` | `RESOURCE_NOT_FOUND` | Usuario, objetivo, ejercicio, programa o recomendación inexistente. |
| `409` | `STALE_ALLOWLIST` / `TRAINER_APPROVAL_REQUIRED` | Cambiaron las limitaciones tras el prefiltrado o el programa sigue pendiente de aprobación. |
| `422` | `EXERCISE_NOT_ALLOWED` / `UNSAFE_DOSAGE` / `INVALID_LLM_SCHEMA` | El LLM devolvió un `exerciseId` fuera de allowlist, dosificación insegura o JSON fuera de esquema. |
| `503` | `AI_PROVIDER_UNAVAILABLE` | Timeout o caída del proveedor LLM; incluye `fallbackAvailable: true` sugiriendo crear un programa `MANUAL`. |

---

## 7. Alineación con el DER (`V1__init_schema.sql` + `V3`) y migración requerida (`V5`)

Al contrastar este contrato contra `V1__init_schema.sql` y `V3__limitacion_vigencia_y_auditoria.sql`, el equipo Core debe incluir una migración `V5__programs_and_recommendations_alignment.sql` (aprobada antes de implementar) con **solo dos ajustes mínimos**:

1. **Hacer nullable `recomendacion_ia.limitacion_id`:**
   - En `V1`, `limitacion_id` está definido como `INTEGER NOT NULL`, pero **HU-016** requiere generar recomendaciones también para usuarios **sin** limitaciones (*"`limitacion_id` cuando aplique"*).
   - Cambio sugerido: `ALTER TABLE recomendacion_ia ALTER COLUMN limitacion_id DROP NOT NULL;`
2. **Estado de validación/activación en `programa_entrenamiento`:**
   - En `V1`, `programa_entrenamiento` contiene `usuario_id`, `entrenador_id`, `objetivo_id`, `nombre`, `fecha_inicio`, `fecha_fin` y `origen`, pero no tiene columna de estado de ciclo de vida (`BORRADOR`, `PENDIENTE_VALIDACION`, `APROBADO`, `ACTIVO`, `RECHAZADO`, `ARCHIVADO`).
   - Cambio sugerido: agregar `estado_validacion VARCHAR(30) NOT NULL DEFAULT 'BORRADOR'` (o tabla de control aprobada por Core) para garantizar el bloqueo transaccional de activación exigido por **HU-011** y **HU-015**.
3. **No inventar columnas no aprobadas:** `equipmentMode`, `daysPerWeek` y `aiMetadata` se mantienen como parámetros de entrada / auditoría técnica en logs o metadatos, sin alterar el DER sin aprobación explícita.

---

## 8. Guía para trabajar en paralelo sin bloqueos

| Equipo / HU | Qué implementa de inmediato (sin esperar al otro) | Con qué prueba mientras tanto |
|---|---|---|
| **Spring Boot + Angular (HU-011)** | Migración `V5`, entidades/casos de uso de `PROGRAMA_ENTRENAMIENTO`, `SEMANA_PROGRAMA`, `SESION_ENTRENAMIENTO`, `DETALLE_SESION`, `RECOMENDACION_IA`, endpoints `/internal/...` y vistas Angular de creación `MANUAL`, revisión y activación. | Tests JUnit con payload `MANUAL` e `IA` de la Sección 4.2/4.4 + mock en Angular usando el DTO de la Sección 4.2. |
| **NestJS (HU-016)** | Validador de `contracts/schemas/routine-recommendation.schema.json`, prompt builder con contexto mínimo + allowlist, adapter LLM (reutilizando `bff-nestjs/src/modules/ai-assistant/adapters/llm/`), endpoint `POST /api/v1/programs/recommendations/generate` y passthroughs de la Sección 5. | Tests Jest con `MockLlmAdapter` y cliente HTTP del Core mockeado con los JSON de las Secciones 3 y 4.4 (incluyendo tests de ID fuera de allowlist, timeout y JSON inválido). |

### Checklist de integración final (cuando ambos PRs llegan a `develop`)
- [ ] Levantar PostgreSQL + `core-springboot` + `bff-nestjs` con `docker-compose.yml`.
- [ ] Probar flujo sin limitaciones: `POST /api/v1/programs/recommendations/generate` → revisar en Angular → aceptar y activar.
- [ ] Probar flujo con limitación activa: verificar que quede `PENDIENTE_VALIDACION` y que `PATCH /api/v1/programs/:id/activate` responda `409`.
- [ ] Probar fallo/timeout del LLM: verificar `503 AI_PROVIDER_UNAVAILABLE` y que `POST /api/v1/programs/manual` siga funcionando.
