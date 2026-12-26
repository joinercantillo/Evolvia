# HU-009: contrato interno BFF - Core y público BFF (catálogo de ejercicios, técnica, nivel y contraindicaciones)

Todas las peticiones al Core requieren:

- `X-Internal-API-Key`: clave compartida entre BFF y Core (si falta o es inválida responde `401`).
- `X-Actor-User-Id`: ID numérico del usuario autenticado extraído del JWT (`sub`) por el BFF.
- `X-Actor-Role`: rol del usuario autenticado (`ATLETA`, `ENTRENADOR` o `ADMIN`) extraído del JWT por el BFF.

> **Invariantes de seguridad HU-009:**
> 1. PostgreSQL pertenece exclusivamente a `core-springboot`; el BFF nunca consulta la base de datos directamente.
> 2. El Core evalúa SIEMPRE el catálogo completo con `SafetyRulesEngine` (HU-007) antes de aplicar búsqueda o filtros.
> 3. Ningún filtro (`q`, `muscleGroup`, `difficulty`, `equipment`, `environment`, `eligibility`) ni el BFF puede alterar, suavizar u omitir el estado de elegibilidad (`PERMITIDO` / `BLOQUEADO`) ni los motivos de bloqueo del Core.
> 4. Las alternativas seguras por entorno (`CASA_SIN_EQUIPO`, `CASA_CON_EQUIPO`, `GIMNASIO`) se calculan exclusivamente sobre ejercicios `PERMITIDO` por el Core, sin asumir nunca disponibilidad de un ejercicio contraindicado.

---

## Endpoints internos Core (`/internal/...`)

| Método y Ruta | Roles permitidos | Query params | Respuesta OK | Errores |
|---|---|---|---|---|
| `GET /internal/users/{userId}/exercises` | `ATLETA` (solo propio), `ENTRENADOR`, `ADMIN` | `q`, `muscleGroup`, `difficulty`, `equipment`, `environment`, `eligibility`, `page` (default `0`), `size` (default `9`, rango `1..50`) | `200` Catálogo paginado con elegibilidad, motivos de bloqueo, metadatos multimedia y facetas | `400`, `401`, `403`, `404` |
| `GET /internal/users/{userId}/exercises/{exerciseId}` | `ATLETA` (solo propio), `ENTRENADOR`, `ADMIN` | — | `200` Ficha técnica completa + elegibilidad + alternativas seguras por entorno | `400`, `401`, `403`, `404` |

---

## Mapeo de endpoints públicos en BFF (`/api/v1/...`)

| Endpoint público BFF | Guards BFF | Endpoint interno Core |
|---|---|---|
| `GET /api/v1/exercises` | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | `GET /internal/users/{req.user.sub}/exercises` |
| `GET /api/v1/exercises/:id` | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | `GET /internal/users/{req.user.sub}/exercises/{id}` |

---

## Parámetros de consulta (`GET /exercises`)

| Parámetro | Tipo | Valores permitidos / reglas |
|---|---|---|
| `q` | `string` (opcional, máx. 120 chars) | Búsqueda insensible a mayúsculas y tildes sobre `name`, `muscleGroup`, `description`, `correctTechnique` y `equipment`. |
| `muscleGroup` | `string` (opcional, máx. 80 chars) | Coincidencia normalizada contra `grupo_muscular`. |
| `difficulty` | `enum` (opcional) | `PRINCIPIANTE`, `INTERMEDIO`, `AVANZADO`. |
| `equipment` | `string` (opcional, máx. 80 chars) | Coincidencia normalizada contra `equipo` (ej. `SIN_EQUIPO`, `BANDA_ELASTICA`, `MANCUERNAS`, `BARRA`, `MAQUINA`, `COLCHONETA`). |
| `environment` | `enum` (opcional) | `CASA_SIN_EQUIPO`, `CASA_CON_EQUIPO`, `GIMNASIO`. |
| `eligibility` | `enum` (opcional, default `ALL`) | `ALL`, `ALLOWED`, `BLOCKED` (filtra la vista sin modificar la evaluación de seguridad). |
| `page` | `integer` (opcional, default `0`) | Entero `>= 0`. |
| `size` | `integer` (opcional, default `9`) | Entero entre `1` y `50`. |

---

## Contratos de respuesta

### 1. Listado paginado (`GET /internal/users/{userId}/exercises`)

```json
{
  "userId": 1,
  "rulesVersion": "1.0.0",
  "evaluatedAt": "2026-03-01T15:35:00Z",
  "disclaimer": "La información registrada es autodeclarada y no constituye diagnóstico ni tratamiento médico.",
  "activeLimitationsCount": 1,
  "page": 0,
  "size": 9,
  "totalElements": 12,
  "totalPages": 2,
  "facets": {
    "muscleGroups": ["core", "espalda", "gluteos", "hombros", "pecho", "piernas"],
    "difficultyLevels": ["PRINCIPIANTE", "INTERMEDIO", "AVANZADO"],
    "equipments": ["BANDA_ELASTICA", "BARRA", "COLCHONETA", "MANCUERNAS", "MAQUINA", "SIN_EQUIPO"],
    "environments": ["CASA_SIN_EQUIPO", "CASA_CON_EQUIPO", "GIMNASIO"]
  },
  "items": [
    {
      "id": 1,
      "name": "Puente de glúteo",
      "muscleGroup": "gluteos",
      "difficultyLevel": "PRINCIPIANTE",
      "description": "Ejercicio de bajo impacto para cadena posterior y estabilidad pélvica.",
      "correctTechnique": "Acuéstate boca arriba con rodillas flexionadas y eleva la cadera contrayendo glúteos sin hiperextender la zona lumbar.",
      "equipment": "COLCHONETA",
      "environment": "CASA_SIN_EQUIPO",
      "media": {
        "url": "/exercises/puente-gluteo.svg",
        "type": "IMAGEN",
        "altText": "Ilustración técnica de puente de glúteo en colchoneta con rodillas flexionadas y cadera elevada alineada.",
        "source": "EvolvIA Biblioteca Ilustrada",
        "license": "CC BY 4.0"
      },
      "eligibilityStatus": "PERMITIDO",
      "allowed": true,
      "blockReasons": []
    }
  ]
}
```

### 2. Ficha técnica detallada (`GET /internal/users/{userId}/exercises/{exerciseId}`)

Incluye todos los campos del ejercicio más `rulesVersion`, `evaluatedAt`, `disclaimer`, `activeLimitationsCount` y `alternativesByEnvironment`:

```json
{
  "userId": 1,
  "rulesVersion": "1.0.0",
  "evaluatedAt": "2026-03-01T15:35:00Z",
  "disclaimer": "La información registrada es autodeclarada y no constituye diagnóstico ni tratamiento médico.",
  "activeLimitationsCount": 1,
  "exercise": {
    "id": 2,
    "name": "Sentadilla con salto",
    "muscleGroup": "piernas",
    "difficultyLevel": "AVANZADO",
    "description": "Ejercicio pliométrico de alto impacto para potencia de tren inferior.",
    "correctTechnique": "Flexiona cadera y rodillas manteniendo el torso estable, impulsa hacia arriba y aterriza amortiguando suavemente.",
    "equipment": "SIN_EQUIPO",
    "environment": "CASA_SIN_EQUIPO",
    "media": {
      "url": "/exercises/sentadilla-salto.svg",
      "type": "IMAGEN",
      "altText": "Ilustración técnica de sentadilla con salto mostrando fase de impulso y aterrizaje controlado.",
      "source": "EvolvIA Biblioteca Ilustrada",
      "license": "CC BY 4.0"
    },
    "eligibilityStatus": "BLOQUEADO",
    "allowed": false,
    "blockReasons": [
      {
        "code": "EXPLICIT_CONTRAINDICATION",
        "limitationId": 1,
        "message": "Alto impacto articular contraindicado para molestia en rodilla izquierda"
      }
    ]
  },
  "alternativesByEnvironment": [
    {
      "environment": "CASA_SIN_EQUIPO",
      "available": true,
      "alternatives": [
        {
          "id": 10,
          "name": "Sentadilla asistida a silla",
          "muscleGroup": "piernas",
          "difficultyLevel": "PRINCIPIANTE",
          "equipment": "SIN_EQUIPO",
          "environment": "CASA_SIN_EQUIPO"
        }
      ]
    },
    {
      "environment": "CASA_CON_EQUIPO",
      "available": true,
      "alternatives": [
        {
          "id": 11,
          "name": "Extensión de rodilla con banda elástica",
          "muscleGroup": "piernas",
          "difficultyLevel": "PRINCIPIANTE",
          "equipment": "BANDA_ELASTICA",
          "environment": "CASA_CON_EQUIPO"
        }
      ]
    },
    {
      "environment": "GIMNASIO",
      "available": true,
      "alternatives": [
        {
          "id": 4,
          "name": "Prensa de piernas",
          "muscleGroup": "piernas",
          "difficultyLevel": "INTERMEDIO",
          "equipment": "MAQUINA",
          "environment": "GIMNASIO"
        }
      ]
    }
  ]
}
```

> Si en un entorno no existen ejercicios `PERMITIDO` compatibles con el mismo grupo muscular, el Core responde `"available": false` y `"alternatives": []`. Jamás propone un ejercicio `BLOQUEADO`.
