# EvolvIA

Plataforma web de entrenamiento físico y transformación corporal personalizada con IA. Integra registro de perfil, antropometría, objetivos, limitaciones, rutinas, seguimiento de sesiones, asesoría de entrenador y adaptación según el rendimiento diario.

> **Estado:** este repositorio contiene la arquitectura objetivo, documentación y backlog. La publicación de historias/documentos no significa que los componentes estén implementados o desplegados.

## Arquitectura oficial

EvolvIA adopta una **Arquitectura Distribuida en Capas con patrón BFF (NestJS) y Core Hexagonal (Spring Boot)**. A nivel global hay tres nodos desplegables: Angular SPA, NestJS BFF/orquestador y Spring Boot Core. El Core Java se despliega como una unidad transaccional modular, no como múltiples microservicios.

| Componente | Tecnología | Responsabilidad |
|---|---|---|
| Frontend SPA | Angular + TypeScript + HTML5/CSS3 | Flujo Atleta y panel Entrenador, formularios reactivos, gráficas antropométricas y consumo exclusivo del BFF. |
| BFF / Orquestador IA | NestJS + TypeScript + Node.js + WebSockets | API pública /api/v1, JWT, DTOs para Angular, agregación de endpoints del Core, orquestación del LLM y alertas en tiempo real. |
| Core transaccional | Java + Spring Boot + JPA + PostgreSQL | Reglas de negocio, dominio, validaciones médicas/contraindicaciones, persistencia y transacciones ACID; arquitectura hexagonal. |
| Proveedor IA | LLM externo (p. ej. Gemini/OpenAI, desacoplado por adapter) | Devuelve propuestas estructuradas limitadas a ejercicios permitidos. No accede a PostgreSQL. |
| Base de datos | PostgreSQL, 3FN | Única fuente relacional de verdad. Spring Boot es el único propietario y único servicio de aplicación con conexión directa. |

### Topología

```mermaid
flowchart TB
  subgraph PUBLIC["Zona pública / Internet HTTPS"]
    ANG["Angular SPA"]
    BFF["NestJS BFF + Orquestador IA"]
    ANG <-->|"HTTPS REST / WebSocket"| BFF
    LLM["Proveedor LLM externo"]
    BFF <-->|"SDK / API"| LLM
  end
  subgraph PRIVATE["Red privada interna"]
    CORE["Java + Spring Boot Core Hexagonal"]
    DB[("PostgreSQL única · 3FN")]
    CORE <-->|"JPA · transacciones ACID"| DB
    BFF <-->|"HTTP interno + X-Internal-API-Key"| CORE
  end
```

### Reglas no negociables
- Angular consume exclusivamente el BFF NestJS; no llama directamente al Core ni a PostgreSQL.
- NestJS es el BFF y orquestador, no el propietario de las tablas PostgreSQL.
- Spring Boot es el único servicio conectado directamente a PostgreSQL. Ningún otro servicio comparte escrituras directas.
- El LLM se invoca desde NestJS mediante adapter y Structured Outputs; no tiene conexión a PostgreSQL.
- El Core Spring Boot es un monolito modular con arquitectura hexagonal dentro de un sistema distribuido.
- API pública versionada bajo `/api/v1`; contratos REST/JSON y OpenAPI.
- La seguridad del entrenamiento se resuelve mediante reglas deterministas en Spring Boot, antes y después del LLM.
- Con limitaciones físicas, una recomendación queda pendiente de aprobación por entrenador certificado.
- Dolor agudo/emergencia excluye la IA y activa protocolo estático y alerta WebSocket.

## Arranque rápido con Docker (stack completo)

Desde la raíz del repositorio puedes levantar **PostgreSQL, Core Spring Boot, BFF NestJS y Frontend Angular** con un único archivo `.env` y un solo comando:

```bash
cp .env.example .env
docker compose up -d --build
```

Servicios disponibles:
- **Frontend Angular (SPA):** `http://localhost:4200`
- **BFF NestJS (API `/api/v1` y Swagger):** `http://localhost:3000/api/docs`
- **Core Spring Boot (Health / Readiness):** `http://localhost:8081/actuator/health/readiness`
- **PostgreSQL desarrollo:** `localhost:5432` (persistido en volumen `evolvia_pgdata`)

Para reconstruir tras cambios de código conservando los datos de PostgreSQL:
```bash
docker compose up -d --build
```

Para levantar únicamente la base de datos aislada de pruebas (`postgres-test` en puerto `5433`):
```bash
docker compose --profile test up -d postgres-test
```

## Flujo funcional principal

1. Usuario se registra.
2. Completa perfil inicial: datos personales, antropometría y objetivos.
3. Declara limitaciones físicas o lesiones.
4. Spring Boot cruza las limitaciones con contraindicaciones y entrega una allowlist de ejercicios seguros.
5. NestJS invoca al proveedor LLM con contexto mínimo y salida JSON estricta.
6. Spring Boot vuelve a validar la propuesta. Si aplica, queda pendiente de validación humana.
7. El usuario solicita asesoría mediante videollamada, mensaje o llamada, según disponibilidad del entrenador.
8. El entrenador valida o ajusta el programa cuando corresponde.
9. El usuario ejecuta sesiones diarias y registra su rendimiento.
10. Si reporta dolor/emergencia, se detiene la sesión, se excluye IA y se activa el protocolo de ayuda.
11. Se realiza seguimiento antropométrico y análisis del progreso.
12. Usuario y entrenador revisan objetivos y ajustes; el programa evoluciona con confirmación y validaciones.

## Funcionalidades del producto
- Registro, autenticación JWT y perfiles Atleta/Entrenador.
- Perfil físico, objetivos, mediciones e historial antropométrico.
- Registro de limitaciones, contraindicaciones y check-in diario.
- Catálogo de ejercicios con grupo muscular, dificultad, técnica y recursos visuales.
- Programas por semanas, días y objetivos; casa sin equipo, casa con equipo y gimnasio.
- Sesiones guiadas, temporizadores, series, repeticiones, carga, descanso y registro de resultados.
- Asistente IA para capturar datos, recomendar y adaptar rutinas.
- Revisión humana de planes cuando existen limitaciones.
- Seguimiento de progreso, alertas de dolor y asesoría.
- Post-MVP: portal avanzado de entrenador, verificación de certificaciones, chat, videollamada y pagos.

## Modelo de dominio del DER

El DER actualizado define **18 entidades relacionales**, todas propiedad exclusiva del Core Spring Boot en PostgreSQL (3FN): `USUARIO`, `PERFIL_FISICO`, `OBJETIVO`, `MEDICION_ANTROPOMETRICA`, `REGISTRO_PROGRESO`, `LIMITACION`, `CONTRAINDICACION`, `EJERCICIO`, `RECOMENDACION_IA`, `ENTRENADOR`, `CONSENTIMIENTO_ENTRENADOR`, `RANKING_ENTRENADOR`, `CONSULTA_ASESORIA`, `PROGRAMA_ENTRENAMIENTO`, `SEMANA_PROGRAMA`, `SESION_ENTRENAMIENTO`, `DETALLE_SESION` y `NOTIFICACIONES` y `NOTIFICACIONES`. Antes de implementar funciones no representadas aún en el DER base (check-in diario detallado, mensajería persistente, verificación de certificaciones y pagos), se deberá aprobar su ampliación en el esquema del Core (ver [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)).

## Estructura objetivo del repositorio

```text
Evolvia/
├── frontend-angular/       # Angular + TypeScript
├── bff-nestjs/             # NestJS BFF, orquestación LLM y WebSockets
├── core-springboot/        # Java + Spring Boot, Core Hexagonal y JPA
├── contracts/              # OpenAPI, JSON Schema y ejemplos
├── docs/                   # Arquitectura, roadmap y ADR
└── infra/                  # Docker, despliegue y observabilidad
```

## Organización del equipo

Equipo objetivo: **6 integrantes**, organizados según la guía técnica:
- 2 integrantes Frontend: Angular + TypeScript.
- 2 integrantes Core Backend: Java + Spring Boot + JPA + PostgreSQL.
- 2 integrantes BFF & IA: TypeScript + Node.js + NestJS + WebSockets + integración LLM.

Todos deben conocer la arquitectura global. La asignación exacta de tareas se refleja en las issues.

## Plan de tres semanas

- **Semana 1:** arquitectura, repositorio, entorno, contratos, identidad, perfil, antropometría, limitaciones, catálogo.
- **Semana 2:** programas, sesiones, rendimiento, extracción IA, guardrails, generación y adaptación.
- **Semana 3:** dashboard, privacidad, emergencias, integración, pruebas, despliegue y aceptación.

MVP: HU-001 a HU-024. Post-MVP: HU-025 a HU-029.

## Calidad y seguridad
- CI con build, lint, pruebas unitarias, integración, contratos y E2E.
- JWT, HTTPS, CORS restringido, secretos en variables seguras y X-Internal-API-Key en llamadas privadas.
- Logs estructurados y correlation ID; no registrar tokens ni datos sensibles.
- Timeouts, keep-alive, compresión, paralelización y caché temporal solo cuando corresponda.
- Fallo de reglas de seguridad implica bloquear la recomendación.
- La IA no diagnostica ni sustituye la valoración profesional.

## Documentación y gestión
- [Arquitectura detallada](docs/ARCHITECTURE.md)
- [Registro de Decisiones de Arquitectura (ADR)](docs/adr/README.md)
- [Base de datos, migraciones y entorno local](docs/DATABASE_SETUP.md)
- [Roadmap](docs/ROADMAP.md)
- [GitHub Project #2](https://github.com/users/joinercantillo/projects/2)
- [Issues HU-001 a HU-029](https://github.com/joinercantillo/Evolvia/issues)
- [Guía para importar issues al Project](docs/GITHUB_PROJECT_SETUP.md)
- [Script PowerShell (Windows)](scripts/import-issues-to-project2.ps1)
- [Script Bash (Linux/macOS)](scripts/import-issues-to-project2.sh)
