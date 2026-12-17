# CI, seguridad y flujo Git de EVOLVIA

## Objetivo
Base de integración continua y seguridad correspondiente exclusivamente a HU-002. No implementa lógica funcional de Angular, NestJS ni Spring Boot.

## Arquitectura obligatoria
- Angular SPA: Node.js/TypeScript; consume exclusivamente el BFF bajo /api/v1.
- NestJS: BFF y orquestador; no accede directamente a PostgreSQL.
- Spring Boot: Core transaccional hexagonal y único componente con conexión directa a PostgreSQL.
- PostgreSQL: única fuente relacional, propiedad exclusiva del Core.
- El LLM se integra desde NestJS mediante adapter y no accede a la base de datos.
- /contracts y /docs son documentación/contratos, no servicios desplegables.

## Workflows
### CI (.github/workflows/ci.yml)
Se ejecuta en cada push a cualquier rama, en PR hacia main/develop y manualmente.
- frontend-angular y bff-nestjs: npm ci, lint si el script existe, tests si el script existe, build si el script existe y npm audit.
- core-springboot: Maven verify o Gradle test/build, detectando el sistema de construcción.
- Los módulos que aún no existen se notifican como pendientes; no se presentan como pruebas ejecutadas.

**Estado observado en la rama base:** el repositorio actualmente contiene README, docs y scripts, pero no existen todavía los directorios frontend-angular, bff-nestjs ni core-springboot. Por eso los jobs están preparados, pero omiten esos módulos hasta que cada subequipo agregue su proyecto, lockfile/wrapper y scripts de prueba/build. La aceptación de ejecución real de los tres nodos sigue pendiente.

### Seguridad (.github/workflows/security.yml)
- Gitleaks escanea secretos en cada push/PR y semanalmente.
- Dependency Review revisa nuevas dependencias en Pull Requests y bloquea vulnerabilidades de severidad alta o crítica.
- No guardar archivos .env reales, tokens, claves privadas, certificados ni datos reales.
- Los secretos de Actions deben guardarse en GitHub Actions Secrets/Variables, nunca en el repositorio.

## Flujo Git
- main: rama estable; solo recibe cambios por PR.
- develop: rama de integración del equipo.
- feature/<hu-id>-<descripcion>: trabajo de una HU.
- fix/<descripcion>: correcciones.
- hotfix/<descripcion>: correcciones urgentes coordinadas desde la rama estable.
- Conventional Commits: feat:, fix:, docs:, test:, ci:, chore:.

## Protección de main (requiere administrador)
Los archivos del repositorio no activan por sí solos la protección. Un administrador debe abrir Settings → Rules → Rulesets → New branch ruleset y crear una regla activa para main:
1. Require a pull request before merging y al menos 1 aprobación.
2. Require status checks to pass; seleccionar los checks CI y Security después de la primera ejecución.
3. Require conversation resolution before merging.
4. Bloquear force pushes y eliminación de la rama.
5. No habilitar bypass para el trabajo ordinario.

El estado de protección observado en GitHub antes de esta implementación estaba desactivado. Se debe comprobar después de que un administrador aplique la regla.

## Permisos y controles
- Workflows con permisos mínimos: contents: read; Dependency Review amplía pull-requests: write solo para comentar resultados en PR.
- No se configuran secretos de despliegue ni credenciales de servicios en CI.
- No usar pull_request_target para ejecutar código no confiable.
- Mantener .env.example sin valores reales y excluir .env* de Git.
- Revisar periódicamente las versiones de GitHub Actions; como endurecimiento adicional, fijarlas a SHA completo revisado.

## Estado de HU-002
- [x] Workflows CI y seguridad agregados.
- [x] Plantillas de Issues y Pull Request agregadas.
- [x] .editorconfig y .gitignore agregados.
- [ ] Ejecución real de lint, tests y build de Angular, NestJS y Spring Boot: pendiente de incorporar los tres proyectos en sus directorios.
- [ ] Protección administrativa de main: pendiente de activar por un administrador.
- [ ] PR de prueba integrado y guía validada por un integrante de cada subequipo.