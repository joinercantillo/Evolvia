# ADR-0001: Arquitectura distribuida en tres nodos con BFF NestJS y Core hexagonal Spring Boot

- **Estado:** Aceptado (pendiente de revisión formal del equipo completo en PR de `HU-001`)
- **Fecha:** 2026-12-16
- **Historia relacionada:** `HU-001` (Issue #1)
- **Responsables:** Equipo EvolvIA (2 Frontend Angular, 2 Core Spring Boot, 2 BFF & IA NestJS)

## Contexto

EvolvIA es una plataforma web de entrenamiento físico y transformación corporal personalizada con IA que combina:
- Experiencia interactiva para Atletas y Entrenadores (formularios reactivos, sesiones guiadas, gráficas antropométricas y alertas en tiempo real).
- Reglas de negocio transaccionales y de seguridad física críticas (lesiones, limitaciones, contraindicaciones y validación humana por entrenador certificado).
- Integración con un proveedor de modelos de lenguaje (LLM) para extracción estructurada, recomendación y adaptación de rutinas.
- Un equipo de 6 integrantes trabajando en paralelo durante un horizonte objetivo de 3 semanas (MVP: `HU-001` a `HU-024`; Post-MVP: `HU-025` a `HU-029`).

Se requiere una arquitectura con límites de responsabilidad claros, propiedad inequívoca de los datos y controles deterministas sobre el uso de IA para evitar acoplamiento accidental, fugas de credenciales o recomendaciones inseguras.

## Decisión

Adoptar una **Arquitectura Distribuida en Capas con patrón BFF (Backend For Frontend) y Core Hexagonal**, compuesta por **exactamente tres nodos desplegables**:

1. **Frontend SPA (`frontend-angular/` — Angular + TypeScript):**
   - Implementa el flujo de Atleta y el panel de Entrenador.
   - Consume exclusivamente la API pública versionada `/api/v1` y los canales WebSocket del BFF NestJS sobre HTTPS/WSS.
   - Nunca se conecta directamente al Core Spring Boot ni a PostgreSQL.

2. **BFF y Orquestador IA (`bff-nestjs/` — NestJS + TypeScript + Node.js + WebSockets):**
   - Organizado por capas (`Presentation/Edge`, `Orchestration`, `Integration/Adapters`, `Realtime`).
   - Es el único borde público para el frontend: valida JWT, aplica CORS y rate limiting, compone DTOs específicos para Angular, agrega respuestas del Core, gestiona WebSockets y orquesta el proveedor LLM externo mediante un *adapter* con *Structured Outputs* (JSON Schema).
   - Se comunica con el Core Spring Boot por red privada/HTTP interno autenticado con `X-Internal-API-Key`.
   - No mantiene conexión directa ni ORM hacia PostgreSQL.

3. **Core Transaccional (`core-springboot/` — Java + Spring Boot + JPA):**
   - Estructurado como un **monolito modular con arquitectura hexagonal** (puertos y adaptadores), no como un conjunto de microservicios internos para el MVP.
   - Es el **único propietario de la base de datos PostgreSQL (3FN)** y de las **18 entidades relacionales** del DER actualizado (`USUARIO`, `PERFIL_FISICO`, `OBJETIVO`, `MEDICION_ANTROPOMETRICA`, `REGISTRO_PROGRESO`, `LIMITACION`, `CONTRAINDICACION`, `EJERCICIO`, `RECOMENDACION_IA`, `ENTRENADOR`, `CONSENTIMIENTO_ENTRENADOR`, `RANKING_ENTRENADOR`, `CONSULTA_ASESORIA`, `PROGRAMA_ENTRENAMIENTO`, `SEMANA_PROGRAMA`, `SESION_ENTRENAMIENTO`, `DETALLE_SESION` y `NOTIFICACIONES`).
   - Ejecuta reglas deterministas de negocio, cruces de contraindicaciones (*allowlist*), postvalidación de respuestas IA, estados de aprobación humana (*Human-in-the-Loop*) y transacciones ACID.

4. **Proveedor LLM externo y política de seguridad de IA en cuatro capas:**
   - El LLM se consume externamente desde NestJS vía *adapter* desacoplado; nunca accede a PostgreSQL.
   - Flujo obligatorio: (1) *allowlist* determinista en Spring Boot → (2) contexto cerrado y *Structured Outputs* en NestJS → (3) postvalidación en Spring Boot y aprobación humana cuando existen limitaciones → (4) *bypass* total de la IA y alerta WebSocket con protocolo estático conservador ante dolor agudo o emergencia.

5. **Contratos y gobierno:**
   - API pública versionada bajo `/api/v1` documentada con OpenAPI y JSON Schema en `contracts/`.
   - Ampliaciones futuras del esquema relacional (check-in diario detallado, mensajería persistente y pagos) deberán definirse explícitamente antes de crear sus migraciones en Spring Boot.

## Alternativas descartadas

- **Dividir el Core Java en múltiples microservicios desde el MVP:** descartado por el sobrecosto operativo, latencia de red innecesaria y complejidad de transacciones distribuidas en un horizonte de 3 semanas con 6 personas.
- **Permitir que NestJS consulte o escriba directamente en PostgreSQL:** descartado porque rompe el principio de *Single Source of Truth*, duplica reglas de dominio y debilita las garantías transaccionales ACID y de seguridad clínica.
- **Crear un microservicio de IA independiente en Java:** descartado porque la orquestación de prompts, agregación de DTOs y WebSockets reside de forma natural en el BFF NestJS mediante un *adapter* intercambiable hacia el proveedor LLM externo.
- **Usar un frontend acoplado al backend Java en lugar de Angular SPA + BFF:** descartado porque el equipo trabaja con subequipos diferenciados (Angular, NestJS y Spring Boot) y requiere contratos REST/WebSocket desacoplados.

## Consecuencias

### Positivas
- Propiedad única de datos y reglas clínicas en Spring Boot (*Single Source of Truth* y *fail closed*).
- Paralelización clara del trabajo entre los tres subequipos (2 Angular, 2 Spring Boot, 2 NestJS/IA) usando contratos OpenAPI y JSON Schema.
- Desacoplamiento del proveedor LLM mediante *adapter*, facilitando cambios de modelo o pruebas con *mocks*.
- Menor superficie de exposición: solo el frontend y el BFF están expuestos a Internet; Core y PostgreSQL permanecen aislados.

### Costos y compromisos
- Todo acceso a datos desde NestJS requiere un endpoint interno del Core Spring Boot y mantenimiento estricto de contratos.
- Se añade un salto HTTP interno entre NestJS y Spring Boot, mitigado con `Keep-Alive`, `Promise.all` para consultas independientes, compresión y caché temporal para catálogos estáticos.
- Los seis integrantes deben revisar y respetar las fronteras de red, seguridad y propiedad de entidades en cada Pull Request.
