# EvolvIA — Configuración de PostgreSQL único, migraciones y entorno local (`HU-003`)

## Regla de arquitectura (Single Source of Truth)
- **PostgreSQL** es la única base de datos relacional del sistema (normalizada a 3FN).
- **`core-springboot/`** es el **único servicio** con credenciales de conexión a PostgreSQL, persistencia JPA y migraciones Flyway.
- **`bff-nestjs/`** y **`frontend-angular/`** **no** deben incluir ORM ni conexión directa a PostgreSQL; todo acceso a datos pasa por la API interna del Core.

## Requisitos previos
- Docker y Docker Compose v2
- Java 21 (JDK)

## 1. Preparar variables de entorno
Desde la raíz del repositorio:

```bash
cp .env.example .env
```

> Nunca subas archivos `.env` reales al repositorio (`.gitignore` los excluye por defecto).

## 2. Levantar el stack completo o solo PostgreSQL de desarrollo

### Opción A — Stack completo en Docker (PostgreSQL + Core + BFF + Frontend)
```bash
docker compose up -d --build
```
Esto construye y levanta en orden `postgres` (`5432`) → `core-springboot` (`8081`) → `bff-nestjs` (`3000`) → `frontend-angular` (`4200`) compartiendo `CORE_INTERNAL_API_KEY` desde el `.env` raíz, manteniendo la persistencia en el volumen `evolvia_pgdata` entre reconstrucciones.

### Opción B — Solo PostgreSQL (para correr Core/BFF/Frontend manualmente)
```bash
docker compose up -d postgres
```

Verifica que los contenedores estén saludables:
```bash
docker compose ps
```

## 3. Ejecutar el Core Spring Boot manualmente (perfil `dev`)
Al arrancar en perfil `dev`, Flyway aplica automáticamente:
1. `core-springboot/src/main/resources/db/migration/V1__init_schema.sql` y migraciones posteriores: crea el esquema completo en PostgreSQL.
2. `core-springboot/src/main/resources/db/seed/R__seed_dev_data.sql`: carga datos **100% ficticios** de manera **idempotente** (`ON CONFLICT DO NOTHING`, sin duplicados y sin datos personales reales).

```bash
cd core-springboot
./mvnw spring-boot:run
```

## 4. Verificar Health y Readiness (dependencia PostgreSQL)
```bash
curl -s http://localhost:8081/actuator/health
curl -s http://localhost:8081/actuator/health/readiness
```

Ambos endpoints deben responder `"status":"UP"` incluyendo el componente `"db":{"status":"UP"}`.

## 5. Ejecutar pruebas automatizadas (perfil `test`)
El perfil `test` utiliza una instancia PostgreSQL dedicada en el puerto `5433` (`tmpfs`, BD limpia en cada levantamiento):

```bash
docker compose --profile test up -d postgres-test
cd core-springboot
./mvnw test
```

Las pruebas verifican:
- Creación de las 18 tablas del DER desde una base de datos vacía.
- Idempotencia del seed ficticio al ejecutarse más de una vez.
- Restricciones de integridad (PK, FK, UK, CHECK y cardinalidades).
- Endpoints `/actuator/health` y `/actuator/health/readiness` con comprobación real de PostgreSQL.

### Credenciales de desarrollo del seed

Los usuarios incluidos en `R__seed_dev_data.sql` comparten la contraseña de
desarrollo `Evolvia#Dev2026`. El seed solo se carga en los perfiles `dev` y
`test`.

## 6. Backup y restauración local
Con el contenedor `postgres` en ejecución desde la raíz del repositorio:

### Crear un backup
```bash
./scripts/backup-db.sh
```
Genera un archivo SQL en `backups/evolvia_dev_<YYYYMMDD_HHMMSS>.sql` (excluido de Git). También puedes indicar una ruta específica:
```bash
./scripts/backup-db.sh backups/mi_respaldo.sql
```

### Restaurar un backup
```bash
./scripts/restore-db.sh backups/mi_respaldo.sql
```

También puedes restaurar en una base de datos alterna (por ejemplo, para probar la restauración sin tocar `evolvia_dev`):
```bash
docker compose exec -T postgres createdb -U evolvia_core evolvia_restore_check
./scripts/restore-db.sh backups/mi_respaldo.sql evolvia_restore_check
docker compose exec -T postgres dropdb -U evolvia_core evolvia_restore_check
```
