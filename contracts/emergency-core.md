# Contrato HU-020 — BFF (NestJS) ↔ Core (Spring Boot)

Endpoint interno para el registro y gestión de eventos de dolor y emergencia.
Todas las peticiones requieren la cabecera `X-Internal-API-Key`.
El `userId` del actor se propaga mediante `X-Actor-User-Id` y el rol mediante `X-Actor-Role`.

## Base URL

`{CORE_URL}/internal/emergencies`

## Endpoints

### 1. Registrar evento de emergencia

`POST /internal/emergencies`

**Cabeceras:**
| Cabecera | Obligatorio | Descripción |
|----------|-------------|-------------|
| `X-Internal-API-Key` | Sí | Clave de API interna del Core |
| `X-Actor-User-Id` | Sí | ID del usuario que realiza la petición (atleta) |
| `X-Actor-Role` | Sí | Rol del actor (`ATLETA`, `ENTRENADOR`, `ADMIN`) |
| `Content-Type` | Sí | `application/json` |

**Cuerpo (request):**
```json
{
  "userId": 123,
  "sessionId": 456,
  "type": "DOLORE",
  "idempotencyKey": "emergency:123:1700000000000:abc123"
}
```

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `userId` | Integer | Sí | ID del atleta que reporta |
| `sessionId` | Integer | No | ID de la sesión de entrenamiento (opcional, pendiente HU-012) |
| `type` | String | Sí | `DOLORE` o `EMERGENCIA` |
| `idempotencyKey` | String | Sí | Clave única para evitar registros duplicados |

**Respuesta OK (201):**
```json
{
  "id": 1,
  "userId": 123,
  "sessionId": 456,
  "type": "DOLORE",
  "status": "CREATED",
  "deliveryStatus": "PENDING_DELIVERY",
  "acknowledged": false,
  "idempotencyKey": "emergency:123:1700000000000:abc123"
}
```

**Errores:**
| Código | Descripción |
|--------|-------------|
| 400 | Datos inválidos, idempotency_key duplicada, tipo inválido |
| 401 | Faltan credenciales internas |
| 500 | Error interno del Core |

---

### 2. Consultar evento de emergencia

`GET /internal/emergencies/{eventId}`

**Cabeceras:** `X-Actor-User-Id`, `X-Actor-Role`

**Respuesta OK (200):** Mismo cuerpo que el registro.

**Errores:**
| Código | Descripción |
|--------|-------------|
| 403 | No autorizado (no es el dueño, ni el entrenador destinatario, ni admin) |
| 404 | Evento no encontrado |

---

### 3. Actualizar estado de entrega

`POST /internal/emergencies/{eventId}/delivery`

**Cabeceras:** `X-Internal-API-Key`, `X-Actor-User-Id`, `X-Actor-Role` (rol `ENTRENADOR` o `ADMIN`)

**Cuerpo (request):**
```json
{
  "eventId": 1,
  "deliveryStatus": "SENT",
  "trainerDestinationId": 789
}
```

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `eventId` | Long | Sí | ID del evento |
| `deliveryStatus` | String | Sí | `PENDING_DELIVERY`, `SENT`, `DELIVERED`, `ACKNOWLEDGED`, `FAILED`, `EXPIRED` |
| `trainerDestinationId` | Integer | No | ID del entrenador destinatario autorizado |

---

### 4. Reconocer recepción (entrenador)

`POST /internal/emergencies/{eventId}/acknowledge`

**Cabeceras:** `X-Actor-User-Id` (entrenador destinatario)

**Respuesta OK (200):** Evento con `acknowledged: true`, `deliveryStatus: ACKNOWLEDGED`.

---

### 5. Resolver evento (entrenador/admin)

`POST /internal/emergencies/{eventId}/resolve`

**Cabeceras:** `X-Actor-User-Id`, `X-Actor-Role` (rol `ENTRENADOR` o `ADMIN`)

**Cuerpo (request):**
```json
{
  "eventId": 1,
  "trainerId": 789,
  "resolution": "El atleta fue atendido y la sesión quedó cancelada."
}
```

---

### 6. Protocolo estático de seguridad

`GET /internal/emergencies/protocol`

**Respuesta OK (200):**
```json
{
  "title": "Protocolo de seguridad — Dolor o emergencia",
  "message": "Detén inmediatamente el ejercicio. ...",
  "steps": [
    "1. Detén inmediatamente el ejercicio.",
    "2. No reanudes el entrenamiento mientras persista el dolor o el riesgo.",
    "3. Solicita evaluación de un profesional de la salud.",
    "4. Ante señales de alarma, contacta los servicios de emergencia locales de inmediato.",
    "5. El entrenador podría no estar disponible; no demores la búsqueda de ayuda urgente esperando su respuesta."
  ],
  "contactEmergencyServices": true,
  "trainerMayNotRespond": true
}
```

## Reglas de negocio Core

1. **Idempotencia:** Si una `idempotencyKey` ya existe, se rechaza con 400.
2. **Autorización de lectura:** Solo el dueño (atleta), el entrenador destinatario y ADMIN pueden leer el evento.
3. **Autorización de reconocimiento:** Solo el entrenador destinatario puede hacer acknowledge.
4. **Autorización de resolución:** Solo el entrenador destinatario o ADMIN puede resolver.
5. **Transaccionalidad:** El registro del evento es transaccional (@Transactional).
6. **LLM excluido:** El Core no invoca al LLM en ningún endpoint de emergencia.

## Pendiente de integración

- El campo `trainerDestinationId` se asigna cuando HU-015 (allowlist/entrenador asignado) esté implementado.
- El campo `sessionId` se conecta con HU-012 (sesión de entrenamiento) cuando exista el servicio de sesiones.
