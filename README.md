# EVOLVIA

Aplicación web de entrenamiento físico personalizado que combina seguimiento corporal, planificación de rutinas, registro del rendimiento y asistencia mediante inteligencia artificial. La plataforma adapta sus recomendaciones a los objetivos, nivel, disponibilidad, equipamiento y estado diario reportado por cada usuario.

> **Estado de este documento:** arquitectura objetivo y guía de trabajo. No significa que todos los servicios estén implementados o desplegados.

## Arquitectura tecnológica acordada

| Capa | Tecnología | Responsabilidad |
|---|---|---|
| Frontend web | **Java + Vaadin** | Interfaz web, navegación, formularios, paneles y experiencia de entrenamiento. |
| Backend principal | **Java + Spring Boot** | API de aplicación, autenticación/autorización, coordinación de casos de uso e integración de servicios. |
| Backend complementario | **NestJS + TypeScript** | Servicio de dominio y persistencia asignada; expone API REST documentada. |
| Base de datos | **PostgreSQL** | Almacenamiento relacional persistente. El acceso de la aplicación se realiza a través del servicio NestJS, propietario de sus esquemas y migraciones. |
| Servicio de IA | **Java + Spring Boot** | Asistente conversacional, extracción estructurada, generación y ajuste de recomendaciones con validaciones de seguridad. |
| Contratos | **REST/JSON + OpenAPI** | Comunicación versionada entre componentes. |

### Vista general

```mermaid
flowchart TD
  U[Usuario en navegador] --> FE[Frontend Java / Vaadin]
  FE --> API[Backend principal Java / Spring Boot]
  API --> NS[Backend complementario NestJS]
  NS --> DB[(PostgreSQL)]
  API --> AI[Servicio IA Java / Spring Boot]
  AI --> API
  API --> FE
```

**Reglas de integración**
- El navegador se comunica con la aplicación web; no accede directamente a PostgreSQL.
- Spring Boot coordina los casos de uso principales y aplica autenticación/autorización.
- NestJS es el único componente de aplicación autorizado a escribir/leer las tablas que se le asignen en PostgreSQL. Ningún otro servicio se conecta directamente a esas tablas.
- El servicio de IA no tiene credenciales de PostgreSQL. Recibe el contexto mínimo necesario por API y devuelve resultados estructurados.
- Las decisiones críticas de seguridad del entrenamiento se validan en reglas deterministas del dominio; el LLM no puede anularlas.
- Los contratos REST se versionan bajo `/api/v1` y se documentan con OpenAPI.

## Funcionalidades del producto

1. Registro, inicio/cierre de sesión y recuperación de acceso.
2. Perfil, objetivos, experiencia, disponibilidad y preferencias.
3. Registro histórico de peso y medidas corporales.
4. Registro de condiciones, molestias, limitaciones y contraindicaciones declaradas.
5. Check-in diario de energía, sueño, fatiga y dolor.
6. Catálogo de ejercicios con instrucciones, variantes, equipo y medios con licencia.
7. Programas multi-semana para casa sin equipo, casa con equipo y gimnasio.
8. Reproductor de entrenamiento con series, repeticiones, pausas y temporizador.
9. Registro de rendimiento real y percepción de esfuerzo.
10. Asistente IA para capturar datos, proponer rutinas y explicar recomendaciones.
11. Ajustes de entrenamiento basados en el rendimiento y estado diario, siempre sujetos a validación y confirmación del usuario.
12. Panel de progreso, historial, privacidad y exportación de datos.
13. Protocolo de seguridad ante dolor o señales de alarma.
14. Funciones Post-MVP: portal de entrenador, verificación de certificaciones, chat, videollamadas y pagos.

## Organización del repositorio propuesta

```text
Evolvia/
├── frontend-web/             # Java + Vaadin
├── backend-core/             # Java + Spring Boot
├── backend-domain/           # NestJS + TypeScript
├── ai-service/               # Java + Spring Boot
├── contracts/                # OpenAPI, JSON Schema y ejemplos
├── docs/
│   ├── ARCHITECTURE.md
│   ├── ROADMAP.md
│   └── decisions/
├── infra/                    # Docker Compose, despliegue y observabilidad
├── .editorconfig
├── .gitignore
└── README.md
```

Los directorios son la estructura objetivo; deben crearse al implementar cada componente. No se deben añadir carpetas vacías como si fueran servicios terminados.

## Responsabilidades por componente

### Frontend web — Java + Vaadin
- Vistas de registro, acceso, onboarding, perfil y preferencias.
- Panel de usuario, medidas, peso, evolución y calendario.
- Catálogo, detalle de ejercicios, rutinas y reproductor de sesiones.
- Interfaz de conversación con el asistente IA.
- Validación de formularios para usabilidad; el servidor vuelve a validar todo.
- Diseño adaptable, accesibilidad, estados de carga/error/vacío y manejo seguro de sesión.

### Backend principal — Java + Spring Boot
- API de aplicación y coordinación de casos de uso.
- Identidad, autorización y políticas de acceso.
- Orquestación de perfil, entrenamiento, historial y recomendaciones.
- Validación de entradas, límites, auditoría y trazabilidad.
- Integración con NestJS y el servicio IA mediante clientes HTTP tipados.
- OpenAPI, versionado, manejo uniforme de errores y observabilidad.

### Backend complementario — NestJS + TypeScript
- Módulos de dominio y persistencia que el equipo asigne explícitamente a este servicio.
- Esquema PostgreSQL, migraciones, repositorios y transacciones de su ámbito.
- Validación de DTO, autorización de operaciones y API documentada.
- No duplicar reglas de negocio que ya pertenecen al backend Spring Boot.
- No compartir escrituras directas a las mismas tablas con otros servicios.

### Servicio IA — Java + Spring Boot
- Conversación y extracción de datos a estructuras tipadas.
- Solicitar confirmación antes de registrar o modificar datos del usuario.
- Generar propuestas de programas usando datos mínimos y ejercicios permitidos.
- Ajustar recomendaciones con check-ins y rendimiento histórico disponible.
- Validar JSON de salida, referencias de ejercicios, volumen, frecuencia y límites.
- Registrar proveedor/modelo, versión de prompt y reglas; ofrecer fallback seguro.
- No diagnosticar, prescribir tratamientos ni sustituir profesionales de salud.

### PostgreSQL
- Persistencia relacional, restricciones, índices y transacciones.
- Backups, restauración probada, migraciones versionadas y datos ficticios de desarrollo.
- Secretos y cadenas de conexión fuera del repositorio.
- NestJS administra el acceso a los esquemas que tenga asignados; la base de datos es un servicio independiente, no una función de NestJS.

## Requisitos no funcionales

- Seguridad: HTTPS, contraseñas con hash robusto, sesiones/tokens seguros, autorización por recurso, rate limiting y gestión de secretos.
- Privacidad: minimización, consentimiento informado, exportación/eliminación según política y no registrar información sensible en logs.
- Calidad: pruebas unitarias, integración y E2E; revisión por Pull Request.
- Disponibilidad: health checks, logs estructurados, métricas y manejo de fallos entre servicios.
- Rendimiento: paginación, índices, límites de carga y timeouts.
- Accesibilidad: navegación por teclado, etiquetas, contraste y mensajes comprensibles.
- Compatibilidad: navegadores modernos en escritorio y móvil.
- Seguridad del entrenamiento: reglas deterministas antes de toda recomendación IA; dolor o alarma bloquea progresión automática.

## Equipo y calendario de referencia

Equipo de **6 integrantes**, objetivo de entrega de **3 semanas**:

| Asignación | Responsabilidad |
|---|---|
| 1 | Frontend Java/Vaadin |
| 2 | Frontend Java/Vaadin e integración de UX |
| 3 | Backend Java/Spring Boot |
| 4 | Backend NestJS y PostgreSQL |
| 5 | Servicio IA Java/Spring Boot |
| 6 | Integración, contratos, pruebas, CI/CD y soporte transversal |

La distribución es orientativa; el equipo debe ajustar responsables según habilidades y dependencias.

- **Semana 1:** arquitectura, repositorio, entorno, contratos, acceso, perfil, datos y catálogo base.
- **Semana 2:** programas, sesiones, registro de rendimiento, asistente IA y guardrails.
- **Semana 3:** adaptación diaria, dashboard, privacidad, integración, pruebas y despliegue MVP.

El alcance MVP corresponde a HU-001–HU-024. HU-025–HU-029 son Post-MVP y no deben desplazar la entrega esencial de tres semanas.

## Calidad y Definition of Done

Una historia se considera terminada cuando:
- Sus criterios de aceptación están comprobados.
- Tiene pruebas pertinentes aprobadas.
- Contratos y documentación están actualizados.
- Pasa build y CI.
- Fue integrada mediante Pull Request revisado.
- No contiene secretos ni datos personales reales en fixtures/logs.
- El flujo fue probado de extremo a extremo cuando aplique.

## Desarrollo local y configuración

Los comandos definitivos de instalación y ejecución se documentarán cuando se creen los cuatro componentes y su configuración real. No se deben copiar comandos de la implementación anterior basada en Express/React como si fueran válidos para esta arquitectura.

Variables esperadas (nombres de referencia; los valores se configuran localmente):
- `SPRING_PROFILES_ACTIVE`
- `SPRING_DATASOURCE_*` solo si un servicio Java necesita una base propia aprobada; no usar para saltarse la propiedad de datos de NestJS.
- `NEST_DATABASE_URL`
- `AI_PROVIDER_*` o variables equivalentes para el proveedor/modelo.
- `AUTH_*`, `CORS_ALLOWED_ORIGINS` y configuración de observabilidad.

Crear archivos `.env` locales a partir de plantillas seguras; nunca subir credenciales reales.

## Documentación relacionada

- [Arquitectura detallada](docs/ARCHITECTURE.md)
- [Roadmap y planificación](docs/ROADMAP.md)

## Aviso

EVOLVIA es una herramienta de apoyo al entrenamiento y seguimiento personal; no diagnostica enfermedades ni sustituye la evaluación de profesionales sanitarios. Las recomendaciones deben respetar las limitaciones declaradas y las reglas de seguridad del producto.


## Gestión del backlog en GitHub

- [GitHub Project #2](https://github.com/users/joinercantillo/projects/2)
- [Guía para importar las 29 historias al Project](docs/GITHUB_PROJECT_SETUP.md)
- [Script PowerShell de importación](scripts/import-issues-to-project2.ps1)
- HU-001–HU-024 corresponden al MVP; HU-025–HU-029 son Post-MVP.
