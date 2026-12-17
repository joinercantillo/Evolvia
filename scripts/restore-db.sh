#!/usr/bin/env bash
# EVOLVIA — Restauración local de backup PostgreSQL
# Uso: ./scripts/restore-db.sh backups/archivo.sql [nombre_bd_destino]

set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Uso: $0 <ruta_backup.sql> [nombre_bd_destino]" >&2
  exit 1
fi

BACKUP_FILE="$1"
if [ ! -f "${BACKUP_FILE}" ]; then
  echo "Error: no existe el archivo de backup '${BACKUP_FILE}'." >&2
  exit 1
fi

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

DB_NAME="${2:-${POSTGRES_DB:-evolvia_dev}}"
DB_USER="${POSTGRES_USER:-evolvia_core}"

echo "Restaurando '${BACKUP_FILE}' en la base de datos '${DB_NAME}'..."
docker compose exec -T postgres psql \
  -v ON_ERROR_STOP=1 \
  -U "${DB_USER}" \
  -d "${DB_NAME}" \
  < "${BACKUP_FILE}"

echo "Restauración completada en '${DB_NAME}'."
