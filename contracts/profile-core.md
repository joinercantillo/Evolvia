# HU-005: Contrato de Perfil Inicial, Antropometría y Objetivos (BFF ↔ Core)

Alineado 100% con el DER oficial (`Diagrama-ER.png` / `V1__init_schema.sql`):
- **`USUARIO`**: `nombre`, `email`, `fecha_nacimiento`, `genero`, `fecha_registro` (los datos personales nunca se duplican en `PERFIL_FISICO`).
- **`PERFIL_FISICO`**: `estatura_cm`, `peso_kg`, `nivel_actividad`, `condiciones_medicas` (relación 1:0..1 con `USUARIO`).
- **`OBJETIVO`**: `tipo`, `valor_meta`, `fecha_limite`, `estado` (relación 1:N con `USUARIO`).

> **Tratamiento de datos sensibles:** `condiciones_medicas` se registra exclusivamente como información de seguridad para adaptar recomendaciones de entrenamiento. **No constituye diagnóstico médico ni sustituye evaluación profesional.** El onboarding requiere consentimiento informado explícito (`consentAccepted: true`) antes de persistir.

---

## 1. Endpoints internos del Core (`core-springboot`)

Todas las peticiones requieren la cabecera `X-Internal-API-Key`. El `userId` siempre corresponde al usuario autenticado propagado por el BFF desde el claim `sub` del JWT.

| Método y Ruta | Cuerpo | Respuesta OK | Errores |
|---|---|---|---|
| `GET /internal/users/{userId}/profile` | — | `200` `ProfileAggregateResponse` | `400`, `401`, `404` |
| `PUT /internal/users/{userId}/onboarding` | `OnboardingRequest` | `200` `ProfileAggregateResponse` | `400`, `401`, `404` |
| `PATCH /internal/users/{userId}/profile` | `UpdateProfileRequest` | `200` `ProfileAggregateResponse` | `400`, `401`, `404` |
| `GET /internal/users/{userId}/objectives` | — | `200` `ObjectiveResponse[]` | `400`, `401`, `404` |
| `POST /internal/users/{userId}/objectives` | `ObjectiveRequest` | `201` `ObjectiveResponse` | `400`, `401`, `404` |
| `PUT /internal/users/{userId}/objectives/{objectiveId}` | `ObjectiveRequest` | `200` `ObjectiveResponse` | `400`, `401`, `403`, `404` |
| `DELETE /internal/users/{userId}/objectives/{objectiveId}` | — | `204` | `400`, `401`, `403`, `404` |

### Payloads Core

#### `OnboardingRequest` (`PUT /internal/users/{userId}/onboarding`)
```json
{
  "personal": {
    "name": "Laura Gómez",
    "birthDate": "1998-05-10",
    "gender": "Femenino"
  },
  "physical": {
    "heightCm": 165.0,
    "weightKg": 68.0,
    "activityLevel": "MODERADA",
    "medicalConditions": "Molestia ocasional en rodilla derecha"
  },
  "objective": {
    "type": "GANAR_MASA",
    "targetValue": 72.0,
    "deadline": "2027-03-15",
    "status": "ACTIVO"
  },
  "consentAccepted": true
}
```

#### `UpdateProfileRequest` (`PATCH /internal/users/{userId}/profile`)
```json
{
  "personal": {
    "name": "Laura Gómez",
    "birthDate": "1998-05-10",
    "gender": "Femenino"
  },
  "physical": {
    "heightCm": 165.0,
    "weightKg": 67.5,
    "activityLevel": "ACTIVA",
    "medicalConditions": null
  }
}
```

#### `ProfileAggregateResponse`
```json
{
  "user": {
    "id": "1",
    "name": "Laura Gómez",
    "email": "laura@evolvia.dev",
    "role": "ATLETA",
    "birthDate": "1998-05-10",
    "gender": "Femenino",
    "registrationDate": "2026-12-14"
  },
  "physicalProfile": {
    "id": "10",
    "heightCm": 165.0,
    "weightKg": 68.0,
    "activityLevel": "MODERADA",
    "medicalConditions": "Molestia ocasional en rodilla derecha"
  },
  "objectives": [
    {
      "id": "20",
      "type": "GANAR_MASA",
      "targetValue": 72.0,
      "deadline": "2027-03-15",
      "status": "ACTIVO"
    }
  ],
  "onboardingCompleted": true
}
```

---

## 2. Endpoints públicos del BFF (`apps/nestjs-bff`, prefijo `/api/v1`)

Todas las rutas requieren `Authorization: Bearer <accessToken>` (`JwtAuthGuard`). El BFF extrae `userId` exclusivamente de `req.user.sub` y compone campos derivados de vista (`age`, `bmi`, `sensitiveDataNotice`) para Angular.

| Método y Ruta | Descripción | Respuesta OK |
|---|---|---|
| `GET /api/v1/profile` | Obtener perfil compuesto, objetivos y estado de onboarding | `200` `ProfileViewResponseDto` |
| `PUT /api/v1/profile/onboarding` | Completar y confirmar onboarding inicial (transaccional en Core) | `200` `ProfileViewResponseDto` |
| `PATCH /api/v1/profile` | Editar datos personales (`USUARIO`) y/o perfil físico (`PERFIL_FISICO`) | `200` `ProfileViewResponseDto` |
| `GET /api/v1/profile/objectives` | Listar objetivos del usuario autenticado | `200` `ObjectiveResponseDto[]` |
| `POST /api/v1/profile/objectives` | Crear nuevo objetivo | `201` `ObjectiveResponseDto` |
| `PUT /api/v1/profile/objectives/:id` | Editar objetivo propio | `200` `ObjectiveResponseDto` |
| `DELETE /api/v1/profile/objectives/:id` | Eliminar objetivo propio | `204` |

---

## 3. Reglas de validación (duplicadas en cliente y servidor)

| Campo | Tabla DER | Regla |
|---|---|---|
| `name` | `USUARIO.nombre` | Requerido, 2 a 150 caracteres (trim) |
| `birthDate` | `USUARIO.fecha_nacimiento` | Requerido en onboarding; fecha pasada válida (edad entre 13 y 120 años) |
| `gender` | `USUARIO.genero` | Opcional; si se declara, máx. 50 caracteres |
| `heightCm` | `PERFIL_FISICO.estatura_cm` | Requerido; entre `40.0` y `280.0` cm (rango inclusivo que bloquea valores clínicamente imposibles) |
| `weightKg` | `PERFIL_FISICO.peso_kg` | Requerido; entre `10.0` y `500.0` kg (rango inclusivo que bloquea valores clínicamente imposibles) |
| `activityLevel` | `PERFIL_FISICO.nivel_actividad` | Requerido; uno de `SEDENTARIO`, `LIGERA`, `MODERADA`, `ACTIVA`, `MUY_ACTIVA` |
| `medicalConditions` | `PERFIL_FISICO.condiciones_medicas` | Opcional; máx. 2000 caracteres; tratado como dato sensible, no diagnóstico |
| `objective.type` | `OBJETIVO.tipo` | Requerido; 2 a 100 caracteres (sugeridos: `PERDER_GRASA`, `GANAR_MASA`, `GANAR_FUERZA`, `MEJORAR_RESISTENCIA` o valor personalizado) |
| `objective.targetValue` | `OBJETIVO.valor_meta` | Opcional; si se informa, `> 0` y `<= 10000` |
| `objective.deadline` | `OBJETIVO.fecha_limite` | Opcional; si se informa, hoy o fecha futura |
| `objective.status` | `OBJETIVO.estado` | Uno de `ACTIVO`, `PAUSADO`, `COMPLETADO`, `CANCELADO` (por defecto `ACTIVO`) |
| `consentAccepted` | Validación onboarding | Debe ser `true` al confirmar el onboarding |

## 4. Propiedad del recurso y consistencia

- Ningún endpoint público acepta `userId` en el body o en la ruta.
- El Core valida que `objectiveId` pertenezca a `userId` en `PUT` y `DELETE`; si el objetivo pertenece a otro usuario responde `403 Forbidden`, y si no existe responde `404 Not Found`.
- `PUT /internal/users/{userId}/onboarding` se ejecuta en una única transacción `@Transactional`: si falla cualquier validación, no se guarda estado parcial en PostgreSQL.

