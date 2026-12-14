# EVOLVIA — Arquitectura técnica oficial

## 1. Propósito y clasificación

EVOLVIA utiliza una **Arquitectura Distribuida en Capas con patrón BFF (Backend For Frontend) y Core Hexagonal**.

- Macroarquitectura: sistema distribuido con tres nodos desplegados independientemente: Angular SPA, NestJS BFF/orquestador y Spring Boot Core.
- Core Java: una sola unidad transaccional modular, organizada con arquitectura hexagonal (puertos y adaptadores). No se divide el Core en microservicios independientes para el MVP.
- BFF NestJS: arquitectura modular en capas (Controllers/Gateways, Services de orquestación y Adapters externos).
- IA: proveedor LLM externo invocado desde NestJS mediante adapter; no es un nodo de negocio con acceso a datos.

## 2. Topología

```mermaid
flowchart TB
  subgraph PUBLIC["Zona pública / Internet · HTTPS"]
    ANG["Cliente Web SPA\nAngular + TypeScript"]
    BFF["BFF + Orquestador IA\nNestJS + TypeScript + WebSockets"]
    LLM["Proveedor LLM externo\nGemini / OpenAI / adapter"]
    ANG <-->|"HTTPS REST + WebSocket"| BFF
    BFF <-->|"SDK/API · JSON estructurado"| LLM
  end
  subgraph PRIVATE["Red privada interna"]
    CORE["Core Backend Transaccional\nJava + Spring Boot · Hexagonal"]
    PG[("PostgreSQL única · 3FN")]
    CORE <-->|"JPA · ACID · @Transactional"| PG
    BFF <-->|"HTTP interno · X-Internal-API-Key"| CORE
  end
```

## 3. Componentes y responsabilidades

### 3.1 Angular SPA — frontend
- Angular + TypeScript + HTML5/CSS3.
- Flujo Atleta y panel Entrenador.
- Formularios reactivos, validaciones de experiencia de usuario y guards de navegación.
- Interceptores JWT.
- Dashboard y gráficas de progreso antropométrico.
- Consume exclusivamente endpoints públicos del BFF: `/api/v1`.
- No se conecta directamente con Spring Boot ni PostgreSQL.

### 3.2 NestJS — BFF y orquestador de IA
Arquitectura modular por capas:
- **Presentation / Edge:** Controllers REST, DTOs, validación, JWT Guards, WebSocket Gateways y CORS.
- **Orchestration:** composición de dashboard, agregación de datos, construcción de prompts, validación de JSON Schema y coordinación del flujo IA.
- **Integration / Adapters:** cliente HTTP hacia Spring Boot con keep-alive y adapter SDK hacia LLM.
- **Realtime:** Socket.io para alertas de dolor/emergencia y asesorías.
- Valida JWT, compone DTOs específicos de Angular y agrega endpoints del Core.
- No mantiene conexión directa ni ORM hacia las tablas de PostgreSQL.

### 3.3 Spring Boot — Core transaccional
Arquitectura hexagonal:
- **Domain:** entidades puras y reglas de negocio, contraindicaciones y políticas de seguridad.
- **Application:** casos de uso y transacciones, por ejemplo GenerarProgramaUseCase y AprobarRutinaUseCase.
- **Infrastructure / Driven adapters:** JPA, Spring Data, PostgreSQL y adaptadores externos.
- **Driving adapters:** controladores REST internos protegidos por X-Internal-API-Key.
- Único propietario de PostgreSQL y único componente con credenciales de conexión.
- Ejecuta validación determinista, postvalidación de respuesta IA y transacciones ACID para aprobar/activar programas.

### 3.4 Proveedor LLM
- Se integra desde NestJS mediante un adapter desacoplado.
- Structured Outputs / JSON Schema, temperatura baja y contexto cerrado.
- Recibe únicamente los IDs de ejercicios autorizados por Spring Boot y datos mínimos necesarios.
- No accede a PostgreSQL.
- No decide reglas clínicas ni puede anular contraindicaciones.

## 4. Regla de oro de persistencia — Single Source of Truth

Existe una sola base relacional PostgreSQL, normalizada a 3FN. **Spring Boot es el único dueño de la base y de las entidades del modelo; NestJS y el proveedor LLM no se conectan directamente.**

El DER entregado muestra entidades como USUARIO, ENTRENADOR, PERFIL_FISICO, OBJETIVO, REGISTRO_PROGRESO, MEDICION_ANTROPOMETRICA, LIMITACION, CONTRAINDICACION, EJERCICIO, RECOMENDACION_IA, CONSULTA_ASESORIA, PROGRAMA_ENTRENAMIENTO, SEMANA_PROGRAMA, SESION_ENTRENAMIENTO y DETALLE_SESION. El texto del documento dice “13 entidades”, pero la lista y el DER visual no coinciden en el conteo. Se debe revisar el modelo fuente y cerrar el número/atributos antes de generar migraciones. No omitir ni inventar tablas para forzar ese número.

Consecuencias:
- JPA/Hibernate en Spring Boot es la única capa de persistencia relacional.
- NestJS consulta y modifica información mediante endpoints internos de Spring Boot.
- Las transacciones que cambian estado de recomendación/programa y aprobación humana se ejecutan dentro del Core.
- Backups, migraciones y credenciales se administran en el servicio PostgreSQL; el acceso de aplicación pertenece al Core.

## 5. Viajes de datos

### 5.1 Viaje estándar (CRUD y agregación BFF)
1. Angular envía HTTPS + JWT a NestJS.
2. NestJS valida token, permisos y DTO.
3. NestJS consulta uno o varios endpoints internos de Spring Boot; puede paralelizar consultas independientes con Promise.all.
4. NestJS compone JSON específico para la vista Angular.
5. NestJS responde al frontend.

### 5.2 Viaje inteligente (IA + seguridad)
1. Angular solicita recomendación o registra perfil/limitaciones mediante NestJS.
2. NestJS envía los datos necesarios a Spring Boot.
3. Spring Boot persiste/consulta el dominio y ejecuta prefiltrado determinista: LIMITACION + CONTRAINDICACION → allowlist de ejercicios seguros.
4. NestJS invoca al LLM con contexto cerrado y solo IDs de allowlist.
5. El LLM devuelve JSON estructurado (IDs, series, repeticiones y dosificación).
6. NestJS valida esquema y reenvía resultado a Spring Boot.
7. Spring Boot vuelve a validar IDs, reglas, limitaciones y dosificación.
8. Si existe limitación física, estado PENDIENTE_VALIDACION hasta aprobación de entrenador certificado.
9. BFF notifica resultado/pendiente a Angular y, si corresponde, al entrenador.

### 5.3 Bypass de emergencia
Ante dolor agudo o emergencia:
- No invocar IA ni generar progresión.
- Pausar sesión y preservar datos parciales.
- NestJS activa WebSocket hacia entrenador autorizado.
- Mostrar protocolo estático conservador y orientar a atención urgente cuando corresponda.
- No prometer que el entrenador responderá ni sustituir servicios médicos.

## 6. Seguridad clínica de IA — cuatro capas

1. **Prefiltrado determinista en Spring Boot (Allowlist):** cruza lesiones/limitaciones con contraindicaciones y entrega al BFF solo ejercicios seguros.
2. **Contexto cerrado y Structured Outputs en NestJS:** LLM recibe IDs permitidos y debe responder JSON conforme a esquema.
3. **Postvalidación + Human-in-the-Loop:** Spring Boot vuelve a validar. Con limitación, plan queda PENDIENTE_VALIDACION hasta que entrenador certificado apruebe.
4. **Bypass de emergencia:** dolor agudo/emergencia excluye IA; NestJS usa WebSocket y protocolos estáticos.

Si una capa determinista falla, el sistema bloquea la recomendación (fail closed).

## 7. Seguridad de red y comunicación
- Angular↔NestJS: HTTPS público.
- NestJS↔Spring Boot: red privada interna cuando el proveedor lo permita y cabecera X-Internal-API-Key.
- NestJS↔LLM: TLS y secretos de proveedor en variables/secret manager.
- CORS restringido al dominio frontend.
- JWT en rutas públicas y WebSocket.
- Timeouts, límites de payload y rate limiting.
- Keep-Alive en HttpModule de NestJS.
- Compresión Gzip/Brotli para respuestas grandes.
- Correlation ID propagado entre servicios.
- Logs sin tokens, prompts sensibles ni datos corporales completos.

## 8. Rendimiento y resiliencia
- Promise.all para llamadas independientes del BFF, con timeouts y manejo de fallos parciales.
- Caché temporal para catálogos/reglas estáticas (por ejemplo 15 minutos) con invalidación al cambiar reglas.
- Respuestas IA compactas: IDs y dosificación, evitando texto extenso innecesario.
- Fallback manual si proveedor LLM no está disponible.
- Reintentos limitados solo para operaciones idempotentes.

## 9. Estructura de carpetas objetivo

### Core Spring Boot
```text
core-springboot/
└── src/main/java/com/evolvia/core/
    ├── shared/
    │   └── security/InternalApiKeyFilter.java
    ├── workouts/
    │   ├── domain/model/
    │   ├── domain/service/
    │   ├── domain/port/in/
    │   ├── domain/port/out/
    │   ├── application/usecase/
    │   └── infrastructure/adapter/
    │       ├── in/web/
    │       └── out/persistence/
    ├── users/
    ├── anthropometry/
    └── coaching/
```

### BFF NestJS
```text
bff-nestjs/
└── src/
    ├── common/                 # JWT Guards, interceptors, filtros
    ├── config/                 # Entorno, HttpModule, Keep-Alive
    └── modules/
        ├── auth/
        ├── dashboard/
        ├── ai-orchestrator/
        │   └── providers/llm.adapter.ts
        └── realtime/
            └── emergency.gateway.ts
```

### Angular SPA
```text
frontend-angular/
└── src/app/
    ├── core/                   # Auth, interceptors, guards
    ├── shared/                 # Componentes reutilizables
    ├── features/
    │   ├── athlete/
    │   ├── trainer/
    │   ├── profile/
    │   ├── anthropometry/
    │   ├── workouts/
    │   ├── sessions/
    │   └── progress/
    └── services/               # Clientes API del BFF
```

## 10. Despliegue
- Angular: Vercel o Netlify, HTTPS y API_URL apuntando solo al BFF.
- NestJS: Railway o Render, servicio público HTTPS, CORS restringido, LLM_API_KEY e INTERNAL_API_KEY.
- Spring Boot: Railway/Render en red privada o protegido con filtro X-Internal-API-Key.
- PostgreSQL: Railway, Supabase o Neon; credenciales exclusivas de Spring Boot, backups automáticos.
- La topología final debe impedir exposición pública directa del Core y de la base de datos.

## 11. Calidad y gestión
- Pruebas unitarias de dominio y casos de uso.
- Pruebas integración Core/PostgreSQL, BFF/Core, adapter LLM y WebSocket.
- Contract tests OpenAPI/JSON Schema.
- E2E del flujo funcional y de los escenarios de seguridad.
- GitFlow ligero: feature/*, Pull Requests revisados, congelamiento de commits antes de sustentación.
- Equipo: 2 Angular, 2 Core Java, 2 NestJS/BFF & IA; los seis integrantes deben dominar la arquitectura completa.
