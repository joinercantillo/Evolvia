#!/usr/bin/env bash
# EVOLVIA — importar HU-001..HU-033 al GitHub Project #2
# Requisitos: GitHub CLI (gh) instalado y autenticado con permiso para editar Projects (scope: project).
# Ejecutar desde Bash (Linux/macOS): ./scripts/import-issues-to-project2.sh

set -euo pipefail

OWNER="joinercantillo"
PROJECT_NUMBER=2
ISSUE_URLS=(
  "https://github.com/joinercantillo/Evolvia/issues/1"
  "https://github.com/joinercantillo/Evolvia/issues/2"
  "https://github.com/joinercantillo/Evolvia/issues/3"
  "https://github.com/joinercantillo/Evolvia/issues/4"
  "https://github.com/joinercantillo/Evolvia/issues/5"
  "https://github.com/joinercantillo/Evolvia/issues/6"
  "https://github.com/joinercantillo/Evolvia/issues/7"
  "https://github.com/joinercantillo/Evolvia/issues/8"
  "https://github.com/joinercantillo/Evolvia/issues/9"
  "https://github.com/joinercantillo/Evolvia/issues/10"
  "https://github.com/joinercantillo/Evolvia/issues/11"
  "https://github.com/joinercantillo/Evolvia/issues/12"
  "https://github.com/joinercantillo/Evolvia/issues/13"
  "https://github.com/joinercantillo/Evolvia/issues/14"
  "https://github.com/joinercantillo/Evolvia/issues/15"
  "https://github.com/joinercantillo/Evolvia/issues/16"
  "https://github.com/joinercantillo/Evolvia/issues/17"
  "https://github.com/joinercantillo/Evolvia/issues/18"
  "https://github.com/joinercantillo/Evolvia/issues/19"
  "https://github.com/joinercantillo/Evolvia/issues/20"
  "https://github.com/joinercantillo/Evolvia/issues/21"
  "https://github.com/joinercantillo/Evolvia/issues/22"
  "https://github.com/joinercantillo/Evolvia/issues/23"
  "https://github.com/joinercantillo/Evolvia/issues/24"
  "https://github.com/joinercantillo/Evolvia/issues/25"
  "https://github.com/joinercantillo/Evolvia/issues/26"
  "https://github.com/joinercantillo/Evolvia/issues/27"
  "https://github.com/joinercantillo/Evolvia/issues/28"
  "https://github.com/joinercantillo/Evolvia/issues/29"
  "https://github.com/joinercantillo/Evolvia/issues/57"
  "https://github.com/joinercantillo/Evolvia/issues/58"
  "https://github.com/joinercantillo/Evolvia/issues/59"
  "https://github.com/joinercantillo/Evolvia/issues/60"
)

# Confirmar autenticación y acceso al proyecto antes de modificarlo.
gh auth status

echo "Añadiendo ${#ISSUE_URLS[@]} historias de EVOLVIA al Project #${PROJECT_NUMBER}..."
for url in "${ISSUE_URLS[@]}"; do
  echo "Añadiendo ${url}"
  if ! gh project item-add "${PROJECT_NUMBER}" --owner "${OWNER}" --url "${url}"; then
    echo "Error: Falló la importación de ${url}. Corrige permisos/autenticación y vuelve a ejecutar; los elementos ya añadidos no se eliminan." >&2
    exit 1
  fi
done

echo "Importación completada. Verifica las ${#ISSUE_URLS[@]} historias en https://github.com/users/${OWNER}/projects/${PROJECT_NUMBER}"
