# Contrato HU-020 — Angular ↔ BFF (NestJS)

Endpoints públicos para el reporte de dolor y emergencia desde el frontend Angular.
Todas las rutas requieren `Authorization: Bearer <accessToken>` (JWT).
El BFF extrae `userId` exclusivamente de `req.user.sub`.

## Base URL

`{BFF_URL}/api/v1/emergency`

## Endpoints

### 1. Reportar dolor o emergencia

`POST /api/v1/emergency/report`

**Descripción:** Registra un evento de emergencia, pausa la sesión (delegado a HU-012 cuando exista),
excluye el LLM, y prepara la notificación al entrenador autorizado vía WebSocket.

**Cuerpo (request):**
```json
{
  "type": "DOLORE",
  "sessionId": 456,
  "idempotencyKey": "emergency:123:1700000000000:abc123"
}
```

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `type` | String | Sí | `DOLORE` o `EMERGENCIA` |
| `sessionId` | Integer | No | ID de la sesión activa (opcional, pendiente HU-012) |
| `idempotencyKey` | String | Sí | Clave única generada por el cliente para evitar duplicados |

**Respuesta OK (201):**
```json
{
  "eventId": 1,
  "status": "CREATED",
  "deliveryStatus": "PENDING_DELIVERY",
  "message": "Evento registrado. La alerta será entregada al entrenador autorizado cuando esté conectado.",
  "trainerMayNotRespond": true,
  "protocol": {
    "title": "Protocolo de seguridad — Dolor o emergencia",
    "message": "...",
    "steps": ["1. Detén inmediatamente el ejercicio.", ...],
    "contactEmergencyServices": true,
    "trainerMayNotRespond": true
  }
}
```

**Errores:**
| Código | Descripción |
|--------|-------------|
| 400 | Datos inválidos |
| 401 | Token requerido o inválido |
| 502 | Core no disponible |
| 503 | Integración no disponible (Core no configurado) |

---

### 2. Consultar estado de evento

`GET /api/v1/emergency/event/{eventId}`

**Respuesta OK (200):**
```json
{
  "id": 1,
  "userId": 123,
  "sessionId": 456,
  "type": "DOLORE",
  "status": "SENT",
  "deliveryStatus": "DELIVERED",
  "acknowledged": false,
  "idempotencyKey": "..."
}
```

---

### 3. Actualizar estado de entrega (entrenador)

`POST /api/v1/emergency/delivery`

**Roles:** `ENTRENADOR`, `ADMIN`

**Cuerpo:**
```json
{
  "eventId": 1,
  "deliveryStatus": "DELIVERED",
  "trainerDestinationId": 789
}
```

---

### 4. Reconocer recepción (entrenador)

`POST /api/v1/emergency/acknowledge`

**Roles:** `ENTRENADOR`, `ADMIN`

**Cuerpo:**
```json
{
  "eventId": 1
}
```

---

### 5. Resolver evento (entrenador/admin)

`POST /api/v1/emergency/resolve`

**Roles:** `ENTRENADOR`, `ADMIN`

**Cuerpo:**
```json
{
  "eventId": 1,
  "trainerId": 789,
  "resolution": "El atleta fue atendido."
}
```

---

### 6. Obtener protocolo estático

`GET /api/v1/emergency/protocol`

**Respuesta OK (200):** Protocolo estático de seguridad (mismo formato que el contrato Core).

## Estados de entrega

| Estado | Descripción |
|--------|-------------|
| `PENDING_DELIVERY` | Alerta preparada, pendiente de enviar |
| `SENT` | Mensaje enviado al gateway WebSocket |
| `DELIVERED` | Mensaje recibido por el cliente del entrenador |
| `ACKNOWLEDGED` | Entrenador reconoció recepción |
| `FAILED` | Error de entrega |
| `EXPIRED` | Evento expirado/resuelto |

## Reglas de seguridad

1. El cliente **nunca** elige al entrenador destinatario. El servidor lo determina.
2. Todos los endpoints requieren JWT válido.
3. El atleta solo puede ver sus propios eventos (o eventos donde es el entrenador destinatario).
4. El LLM está completamente excluido del flujo de emergencia.

## Pendiente de integración

- WebSocket Gateway: requiere `@nestjs/websockets` y `socket.io` (pendiente de `npm install`).
- Asignación de entrenador: pendiente de HU-015.
- Pausa de sesión: pendiente de HU-012.
