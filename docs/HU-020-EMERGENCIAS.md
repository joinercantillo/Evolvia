# HU-020 — Protocolo de Dolor y Emergencias

Epic: EPIC-13 Seguridad y emergencias  
Prioridad: P0  
Estimación: 8 puntos  
Semana: 3  
Rama: `feature/hu-020-emergency`  
Estado: Implementado (desacoplado de dependencias pendientes)

## Historia de usuario

"Como usuario en una sesión, quiero poder reportar dolor o una emergencia y recibir una respuesta segura para detener el entrenamiento y solicitar ayuda."

## Alcance implementado

### Angular (frontend)
- Componente `EmergencyReportComponent`: botón de reporte de dolor y emergencia, selección de tipo, vista de protocolo estático, indicador de estado de entrega, mensajes de error.
- Servicio `EmergencyApiService`: cliente HTTP hacia `/api/v1/emergency/*` con interceptor JWT.
- Ruta: `/emergencia` protegida por `authGuard`.
- Modelo de datos: `EmergencyType`, `DeliveryStatus`, `EmergencyStatus`, `EmergencyEventResponse`, `EmergencyProtocol`.

### NestJS (BFF)
- Módulo `EmergencyModule`: controlador, servicio, orquestador, gateway WebSocket.
- Controlador `EmergencyController`: endpoints `POST /report`, `GET /event/:eventId`, `POST /delivery`, `POST /acknowledge`, `POST /resolve`, `GET /protocol`.
- Servicio `EmergencyService`: orquestación de llamadas a Core vía HTTP con `X-Internal-API-Key`.
- Orquestador `EmergencyOrchestrator`: coordina persistencia + notificación WebSocket.
- Gateway `EmergencyGateway`: WebSocket en namespace `/emergency`, autenticación JWT, salas `trainer:{id}` y `user:{id}`, eventos `emergency.alert`, `emergency.delivery.update`, `emergency.acknowledged`.
- Excepciones: `EmergencyException`, `EmergencyNotAuthorizedException`, `EmergencyNotFoundException`, `EmergencyCoreUnavailableException`, `EmergencyIntegrationNotAvailableException`.
- DTOs: `EmergencyCreateDto`, `EmergencyEventResponseDto`, `EmergencyDeliveryUpdateDto`, `EmergencyAcknowledgeDto`, `EmergencyResolveDto`, `EmergencyProtocolDto`, `EmergencyErrorDto`.

### Spring Boot Core
- Migración `V5__emergency_events.sql`: tabla `evento_emergencia` con FK a `usuario`, `sesion_entrenamiento`, `entrenador`.
- Entidad JPA `EventoEmergenciaEntity`.
- Repositorio `EventoEmergenciaRepository`.
- Puerto de entrada `EmergencyEventUseCases`.
- Servicio `EmergencyEventService` (implementa el puerto, transaccional).
- Controlador `EmergencyController`: endpoints internos `/internal/emergencies/*`.
- DTOs: `EmergencyDtos` con `CreateEmergencyEventRequest`, `EmergencyEventResponse`, `EmergencyProtocolResponse`.

## Dependencias de otras HUs

| Historia | Estado | Relación con HU-020 |
|----------|--------|---------------------|
| HU-008 | NO implementada | HU-020 registra emergencias de forma independiente. Puede integrarse posteriormente sin duplicar registros. |
| HU-012 | NO implementada | HU-020 acepta `sessionId` opcional. La pausa real de sesión se delega a HU-012 cuando exista. |
| HU-014 | Implementado en NestJS (Core pendiente) | Comparte infraestructura JWT y adaptador HTTP a Core. El LLM está excluido de HU-020. |
| HU-015 | Implementada | Proporciona allowlist y validación de entrenador. HU-020 reutiliza la autorización de entrenador cuando esté disponible. |

## Requisitos funcionales

| Req | Descripción | Estado | Evidencia |
|-----|-------------|--------|-----------|
| RF-01 | Botón de dolor/emergencia durante la sesión | CUMPLE | `emergency-report.component.ts` |
| RF-02 | Diferenciación dolor vs emergencia | CUMPLE | `EmergencyType` enum, selector en componente |
| RF-03 | Pausa inmediata de la sesión | CUMPLE PARCIAL | Interfaz visual de pausa; pausa real delegada a HU-012 |
| RF-04 | Detención de temporizadores | CUMPLE PARCIAL | Interfaz visual; lógica real delegada a HU-012 |
| RF-05 | Conservación del progreso parcial | CUMPLE PARCIAL | `sessionId` opcional en evento; progreso se conserva en sesión HU-012 |
| RF-06 | Detención de generación/ajuste de IA | CUMPLE | HU-020 no invoca al LLM en ningún punto |
| RF-07 | Exclusión completa del LLM | CUMPLE | No hay llamadas al adapter LLM en el flujo de emergencia |
| RF-08 | Registro del evento | CUMPLE | `V5__emergency_events.sql`, `EventoEmergenciaEntity`, `EmergencyEventService` |
| RF-09 | Notificación al entrenador autorizado | CUMPLE PARCIAL | WebSocket Gateway listo; asignación de entrenador pendiente de HU-015 |
| RF-10 | Confirmación de estado de entrega | CUMPLE | Estados `PENDING_DELIVERY` → `SENT` → `DELIVERED` → `ACKNOWLEDGED` |
| RF-11 | Alternativa si no hay entrenador conectado | CUMPLE | Protocolo estático indica contactar servicios de emergencia locales |
| RF-12 | Protocolos estáticos conservadores | CUMPLE | `EmergencyDtos.getStaticProtocol()`, `GET /emergency/protocol` |
| RF-13 | Orientación a servicios de emergencia locales | CUMPLE | Protocolo incluye `contactEmergencyServices: true` |
| RF-14 | Registro de resolución | CUMPLE | `POST /emergency/resolve`, campos `resolucion`, `fecha_resolucion` |
| RF-15 | Acceso restringido a eventos | CUMPLE | Validación por propiedad y rol en `EmergencyController` y `EmergencyEventService` |

## Análisis de seguridad

- **Autenticación:** JWT requerido en todos los endpoints Angular↔BFF y BFF↔Core (`X-Internal-API-Key`).
- **Autorización:** El servidor determina el entrenador destinatario. El cliente nunca lo elige.
- **Control de acceso:** Solo el dueño del evento, el entrenador destinatario y ADMIN pueden leer/resolver.
- **Idempotencia:** `idempotencyKey` única en Core evita registros duplicados.
- **LLM excluido:** Ningún endpoint de emergencia invoca al proveedor LLM.
- **Datos mínimos:** Se registran solo usuario, sesión (opcional), tipo, estado, entrenador destinatario, resolución.
- **Logs:** No se registran tokens ni datos sensibles corporales.

## WebSocket

- Namespace: `/emergency`
- Autenticación: JWT vía `handshake.auth.token`
- Salas: `trainer:{trainerId}`, `user:{userId}`
- Estados de entrega diferenciados (enviado ≠ entregado ≠ reconocido)
- Reintentos idempotentes
- Si el entrenador está desconectado, el estado queda `PENDING_DELIVERY`

## Persistencia

Tabla `evento_emergencia` (migración V5):
- `id` (BIGSERIAL PK)
- `usuario_id` (FK usuario)
- `sesion_id` (FK sesion_entrenamiento, nullable)
- `tipo` (DOLORE/EMERGENCIA)
- `estado` (CREATED, PENDING_DELIVERY, SENT, DELIVERED, ACKNOWLEDGED, FAILED, EXPIRED)
- `fecha_creacion`
- `entrenador_destinatario_id` (FK entrenador, nullable)
- `estado_entrega`
- `reconocimiento`
- `fecha_reconocimiento`
- `resolucion`
- `fecha_resolucion`
- `idempotency_key` (UNIQUE)
- `protocolo_mostrado`
- `fallback_usado`

Índices en `usuario_id`, `sesion_id`, `entrenador_destinatario_id`, `estado`, `idempotency_key`.

## Contratos de integración futura

| Contrato | Ruta | Propósito |
|----------|------|-----------|
| emergency-core | `contracts/emergency-core.md` | BFF↔Core endpoints internos |
| emergency-bff | `contracts/emergency-bff.md` | Angular↔BFF endpoints públicos |
| emergency-websocket | `contracts/emergency-websocket.md` | Eventos WebSocket y estados de entrega |

## Variables de entorno

- `CORE_URL` — URL del Core Spring Boot
- `CORE_INTERNAL_API_KEY` — Clave interna para llamadas BFF→Core
- `JWT_SECRET` — Secreto para verificación JWT
- `CORS_ORIGIN` — Origen permitido para WebSocket

## Pruebas

Las pruebas unitarias e integración deben cubrir:
- Usuario autenticado / no autenticado
- Atleta dueño vs ajeno a la sesión
- Entrenador autorizado vs no autorizado
- Dolor pausa inmediatamente / Emergencia pausa inmediatamente
- LLM excluido del flujo
- Entrenador conectado / desconectado / sin asignación
- Mensaje duplicado / Reintento / Reconexión
- Evento duplicado / Idempotencia / Resolución / Acceso restringido

## Registro de verificación (2026-12-23)

Correcciones y verificaciones aplicadas durante la consolidación de HU-020:

- **BFF:** `reportEmergency` ahora delega en `EmergencyOrchestrator.handleEmergencyReport` (antes llamaba directo al servicio y perdía la notificación WebSocket y la forma de respuesta enriquecida del contrato: `eventId`, `message`, `protocol`, `trainerMayNotRespond`). El orquestador acepta la `idempotencyKey` del cliente. Se añadió `EmergencyReportResponseDto`.
- **BFF tests:** se corrigieron specs (mock de `JwtAuthGuard`/`RolesGuard`, `module.init()`, `isAxiosError` en error simulado, `coreAvailable`). Resultado: 133/133 pruebas de NestJS en verde; build OK.
- **Angular:** se corrigieron errores de build (`reporting()` → `submitting()`, nullable `protocol()`, falta `CommonModule`) y el spec migrado de Jasmine a Vitest. Resultado: build OK; 24/24 pruebas en verde.
- **Core:** se corrigió un NPE potencial en `acknowledgeEmergency` cuando `entrenador_destinatario_id` es nulo (comparación `.equals` sobre null). Los enums (`EmergencyEventType`, `EmergencyEventStatus`, `DeliveryStatus`), la entidad `EventoEmergenciaEntity`, el repositorio y la migración V5 son coherentes entre sí (FKs, UNIQUE idempotency, CHECKs, índices).
- **Core build/test:** BLOQUEADO por entorno — no hay JDK instalado (`java`/`mvn`/`JAVA_HOME` no disponibles). Verificación de Core fue estática (revisión de fuentes), no compilación.

## Limitaciones

1. HU-008 (registro diario de dolor) no está implementada; HU-020 registra eventos de emergencia de forma independiente.
2. HU-012 (sesión de entrenamiento) no está implementada; la pausa real de sesión y temporizadores se delega a HU-012.
3. La asignación de entrenador autorizado depende de HU-015.
4. Las dependencias WebSocket (`@nestjs/websockets`, `socket.io`) requieren `npm install` en `bff-nestjs/`.

## Procedimiento de integración futura

- **Con HU-008:** Reutilizar `evento_emergencia` para eventos de dolor durante sesión; diferenciar reporte cotidiano de evento urgente.
- **Con HU-012:** Conectar `sessionId` con el servicio de sesión real; implementar pausa de temporizadores al recibir evento de emergencia.
- **Con HU-015:** Implementar lógica de asignación de entrenador destinatario autorizado en `EmergencyOrchestrator.notifyTrainer`.
