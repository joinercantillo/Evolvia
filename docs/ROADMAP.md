# Roadmap de EvolvIA

## Horizonte
- Equipo: 6 integrantes.
- Duración objetivo: 3 semanas.
- Arquitectura: Angular SPA + NestJS BFF/orquestador + Spring Boot Core Hexagonal + PostgreSQL único propiedad de Spring Boot.
- MVP: HU-001 a HU-024.
- Post-MVP: HU-025 a HU-029.

## Semana 1 — Fundamentos, perfil y seguridad física
- HU-001 Arquitectura distribuida y límites de componentes.
- HU-002 Monorepo, GitFlow y CI.
- HU-003 PostgreSQL único, migraciones y entorno local.
- HU-004 Registro y autenticación JWT.
- HU-005 Perfil inicial, antropometría y objetivos.
- HU-006 Mediciones e historial corporal.
- HU-007 Limitaciones, lesiones y contraindicaciones.
- HU-008 Estado diario, molestias y dolor.
- HU-009 Catálogo de ejercicios y técnica.
- HU-010 Contratos OpenAPI, DTOs y JSON Schema IA.

## Semana 2 — Programas, sesiones e IA segura
- HU-011 Programa personalizado por semanas y objetivos.
- HU-012 Sesión diaria, temporizador y registro.
- HU-013 Rendimiento, series, cargas y feedback.
- HU-014 Asistente conversacional para capturar datos con confirmación.
- HU-015 Allowlist determinista y bloqueo preventivo.
- HU-016 Generación IA con Structured Outputs y postvalidación.
- HU-017 Adaptación por rendimiento y aprobación de usuario/entrenador.

## Semana 3 — Seguimiento, emergencia e integración
- HU-018 Dashboard de progreso y tendencias.
- HU-019 Consentimiento, privacidad y derechos de datos.
- HU-020 Protocolo de dolor/emergencia y alertas WebSocket.
- HU-021 Dashboard diferenciado Atleta/Entrenador mediante BFF.
- HU-022 Pruebas unitarias, integración, contratos y E2E.
- HU-023 Despliegue y observabilidad de los tres nodos.
- HU-024 Aceptación del MVP y entrega técnica.

## Post-MVP
- HU-025 Portal de entrenador, clientes asignados y validación de rutinas.
- HU-026 Verificación de certificaciones.
- HU-027 Mensajería y alertas en tiempo real.
- HU-028 Videollamadas con proveedor externo.
- HU-029 Pagos de asesorías y comisiones.

## Distribución de equipo sugerida
- 2 integrantes Angular: SPA, formularios, dashboard y reproductor de sesión.
- 2 integrantes Core: Java/Spring Boot, dominio, JPA, PostgreSQL, reglas médicas y transacciones.
- 2 integrantes BFF/IA: NestJS, JWT edge, DTOs, agregación, WebSockets, adapter LLM y Structured Outputs.
- Los seis integrantes participan en revisión de arquitectura, contratos y pruebas integradas.

## Reglas de coordinación
- Cada HU contiene historia, alcance, criterios verificables por mini-funcionalidad, Definition of Done, fase, prioridad, estimación, responsable y dependencias.
- Resolver dependencias antes de iniciar tareas bloqueadas.
- Angular consume únicamente el BFF.
- Spring Boot es único propietario y único acceso de aplicación a PostgreSQL.
- NestJS no debe incorporar un ORM/conexión a las tablas del Core.
- Cada cambio de contrato debe actualizar OpenAPI y notificar a consumidores.
- No marcar una HU como terminada solo porque compile.
- Tres semanas es un objetivo de planificación; revisar capacidad y riesgos semanalmente.
