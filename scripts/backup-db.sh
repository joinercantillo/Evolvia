#!/usr/bin/env bash
# EVOLVIA — Backup lógico local de PostgreSQL (solo entorno de desarrollo/pruebas)
# Uso: ./scripts/backup-db.sh [ruta_salida.sql]

set -euo pipefail

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

DB_NAME="${POSTGRES_DB:-evolvia_dev}"
DB_USER="${POSTGRES_USER:-evolvia_core}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
OUTPUT_FILE="${1:-backups/${DB_NAME}_${TIMESTAMP}.sql}"

mkdir -p "$(dirname "${OUTPUT_FILE}")"

echo "Generando backup de '${DB_NAME}' en '${OUTPUT_FILE}'..."
docker compose exec -T postgres pg_dump \
  -U "${DB_USER}" \
  -d "${DB_NAME}" \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  > "${OUTPUT_FILE}"

echo "Backup completado: ${OUTPUT_FILE}"
