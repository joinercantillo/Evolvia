# Arquitectura de EVOLVIA

## 1. Objetivo

Definir una aplicación web modular implementada con frontend Java, backend principal Java/Spring Boot, backend complementario NestJS, PostgreSQL y un servicio de IA Java/Spring Boot. Los servicios se integran mediante contratos REST versionados.

## 2. Decisiones arquitectónicas

### ADR-001 — Aplicación web con frontend Java
**Decisión:** utilizar Vaadin para construir la interfaz web en Java.  
**Motivo:** permite que las vistas y la lógica de interacción se desarrollen principalmente en Java y se entreguen al navegador como aplicación web.  
**Consecuencia:** el equipo debe conocer el ciclo de vida de Vaadin, sus componentes, navegación, seguridad y despliegue web.

### ADR-002 — Backend principal Java/Spring Boot
**Decisión:** Spring Boot será la capa principal de aplicación y coordinación.  
**Responsabilidades:** casos de uso, autenticación/autorización, orquestación, validaciones de aplicación, integración con servicios y contratos públicos.

### ADR-003 — Backend complementario NestJS
**Decisión:** mantener un servicio NestJS + TypeScript separado para los módulos de dominio y persistencia asignados.  
**Regla de propiedad:** NestJS es responsable exclusivo de las tablas/esquemas asignados. Spring Boot y el servicio IA consultan o solicitan cambios a través de la API NestJS; no acceden directamente a esas tablas.

### ADR-004 — PostgreSQL
**Decisión:** PostgreSQL como base relacional.  
**Reglas:** migraciones versionadas, restricciones, índices, backups y datos ficticios. PostgreSQL es independiente del framework; NestJS gestiona el acceso de aplicación a los esquemas que posee.

### ADR-005 — Servicio de IA Java
**Decisión:** servicio independiente Java/Spring Boot.  
**Reglas:** sin conexión directa a PostgreSQL; recibe contexto mínimo por API; devuelve resultados estructurados; reglas deterministas de seguridad prevalecen sobre la salida del modelo.

## 3. Diagrama de contenedores

```mermaid
flowchart LR
  Browser[Navegador] --> Vaadin[Frontend Java / Vaadin]
  Vaadin --> Core[Backend Java / Spring Boot]
  Core --> Domain[Backend NestJS / TypeScript]
  Domain --> PG[(PostgreSQL)]
  Core --> AI[Servicio IA Java / Spring Boot]
  AI --> Core
```

## 4. Límites y propiedad de datos

| Dominio | Servicio responsable propuesto | Datos principales |
|---|---|---|
| Identidad y acceso | Spring Boot | usuarios, credenciales, sesiones, roles |
| Perfil y preferencias | NestJS | datos del perfil y preferencias |
| Antropometría | NestJS | peso y medidas con historial |
| Check-in diario | NestJS | energía, sueño, fatiga, dolor auto-reportados |
| Catálogo y equipamiento | NestJS | ejercicios, equipo, variantes y restricciones |
| Programas y sesiones | NestJS | planes, calendario, sesiones y rendimiento |
| IA y trazabilidad de generación | Spring Boot / servicio IA | solicitudes, versiones de reglas/modelo y resultados |
| Auditoría de aplicación | Spring Boot | eventos de seguridad y trazabilidad de casos de uso |

Esta asignación es una propuesta inicial que se debe ratificar en HU-001. Cada tabla debe tener un único servicio propietario. Evitar bases compartidas con escrituras desde varios servicios.

## 5. Contratos y comunicación

- REST/JSON sobre HTTPS.
- Prefijo público `/api/v1`.
- OpenAPI por servicio, almacenado en `contracts/openapi/`.
- DTO explícitos; no exponer entidades ORM.
- Errores uniformes con código, mensaje seguro, correlación y detalles de validación.
- Paginación y filtros consistentes.
- Fechas ISO-8601 con zona horaria explícita; medidas con unidad explícita.
- Timeouts, reintentos limitados e idempotencia en operaciones que puedan repetirse.
- Correlation ID propagado entre servicios.
- No registrar tokens, contraseñas, datos corporales ni contenido sensible de conversaciones.

## 6. Flujo de recomendación IA

1. El usuario inicia conversación o solicita ajuste.
2. Spring Boot verifica identidad, permisos y consentimiento.
3. Se consulta a NestJS únicamente por los datos necesarios.
4. Se ejecuta primero el motor determinista de seguridad.
5. El servicio IA recibe el contexto mínimo y el conjunto de ejercicios permitidos.
6. El modelo devuelve una estructura JSON.
7. El servicio valida esquema y reglas de dominio; ejercicios bloqueados no pueden reaparecer.
8. Spring Boot presenta propuesta, explicación y advertencias.
9. El usuario acepta o rechaza; solo una aceptación explícita persiste cambios del programa.
10. Se registra trazabilidad técnica sin guardar información sensible innecesaria.

Ante dolor/alarma, la generación de progresión se detiene y se activa el protocolo definido por producto. Si falla el motor de seguridad, se falla de forma cerrada: no se recomienda.

## 7. Seguridad, privacidad y salud

- Autenticación segura, autorización por usuario y recurso.
- Contraseñas con algoritmo de hash apropiado; nunca cifrado reversible.
- Rate limiting en registro, acceso y endpoints sensibles.
- Validación de entrada en frontend y servidor.
- Secretos por variables de entorno/secret manager.
- Consentimiento versionado y revocable cuando corresponda.
- Minimización de datos enviados a proveedores de IA.
- Exportación y eliminación conforme a política y obligaciones aplicables.
- La IA no diagnostica ni prescribe tratamientos.
- Reglas conservadoras y bloqueos deterministas para condiciones incompatibles.

## 8. Pruebas y operación

- Unitarias por módulo y servicio.
- Integración de APIs y persistencia con PostgreSQL de pruebas.
- Contratos OpenAPI y pruebas de compatibilidad.
- E2E del flujo registro → onboarding → rutina → sesión → progreso.
- Casos adversos del motor de seguridad IA.
- Health/readiness checks, logs estructurados, métricas y alertas.
- Backup y prueba periódica de restauración.
- CI: formato, análisis estático, pruebas y build en Pull Request.

## 9. Estructura objetivo del monorepo

```text
frontend-web/
backend-core/
backend-domain/
ai-service/
contracts/openapi/
contracts/schemas/
docs/decisions/
infra/
```

Los componentes se implementarán por etapas; no asumir que la arquitectura documentada ya está desplegada.
