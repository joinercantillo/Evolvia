# Contrato HU-020 — WebSocket (NestJS Gateway) — Alertas de emergencia

Namespace: `/emergency`

## Autenticación

El cliente debe autenticarse enviando el JWT en `handshake.auth.token`:
```js
const socket = io('/emergency', {
  auth: { token: '<accessToken>' }
});
```

El servidor verifica el token y extrae `sub` (userId) y `role`.

## Salas (rooms)

| Sala | Descripción |
|------|-------------|
| `trainer:{trainerId}` | Sala personal del entrenador. Solo él recibe alertas dirigidas a su usuario. |
| `user:{userId}` | Sala personal del atleta. Recibe confirmaciones de estado de entrega. |

## Eventos del servidor → cliente

### `authenticated`
Emitido tras autenticación exitosa.
```json
{
  "userId": "123",
  "role": "ATLETA",
  "timestamp": "2026-12-23T00:00:00.000Z"
}
```

### `emergency.alert`
Emitido al entrenador en su sala `trainer:{trainerId}` cuando hay una nueva alerta.
```json
{
  "eventId": 1,
  "userId": 123,
  "type": "EMERGENCIA",
  "status": "SENT",
  "deliveryStatus": "SENT",
  "timestamp": "2026-12-23T00:00:00.000Z",
  "deliveredAt": "2026-12-23T00:00:01.000Z"
}
```

### `emergency.delivery.update`
Emitido al atleta en su sala `user:{userId}` cuando cambia el estado de entrega.
```json
{
  "eventId": 1,
  "deliveryStatus": "DELIVERED",
  "acknowledged": false,
  "timestamp": "2026-12-23T00:00:02.000Z"
}
```

### `emergency.acknowledged`
Emitido al atleta cuando el entrenador reconoce la recepción.
```json
{
  "eventId": 1,
  "trainerId": "789",
  "acknowledgedAt": "2026-12-23T00:00:03.000Z"
}
```

## Eventos del cliente → servidor

### `emergency.subscribe`
El cliente se une a su sala correspondiente según su rol.
```json
{ }
```

## Estados de entrega diferenciados

| Estado | Significado |
|--------|-------------|
| `CREATED` | Evento registrado en Core (base de datos) |
| `PENDING_DELIVERY` | Alerta preparada para enviar |
| `SENT` | Mensaje enviado al gateway WebSocket |
| `DELIVERED` | Mensaje recibido por el cliente del entrenador (ACK técnico) |
| `ACKNOWLEDGED` | Entrenador reconoció recepción (acción humana) |
| `FAILED` | Error de entrega |
| `EXPIRED` | Evento resuelto/expirado |

**Nota:** `DELIVERED` es un ACK técnico de recepción del socket. `ACKNOWLEDGED` es la acción humana del entrenador. No son equivalentes.

## Reglas de entrega

1. El entrenador destinatario lo determina el servidor (nunca el cliente).
2. Si el entrenador está desconectado, el estado queda `PENDING_DELIVERY` y se reintenta al reconectar.
3. Los reintentos son idempotentes (mismo `idempotencyKey` no genera duplicados).
4. El cliente atleta nunca elige a qué entrenador enviar datos privados.

## Pendiente de integración

- Requiere dependencias `@nestjs/websockets`, `@nestjs/platform-socket.io`, `socket.io` en `bff-nestjs/package.json` (ya agregadas, pendiente `npm install`).
- La lógica de asignación de entrenador autorizado está pendiente de HU-015.
