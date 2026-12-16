# Importar el backlog al GitHub Project 2

El conector GitHub disponible permite crear y verificar issues del repositorio, pero no expone una operación para escribir elementos en GitHub Projects V2. Por eso se incluye un script oficial de GitHub CLI para completar la asociación con el Project #2 desde una sesión autenticada del propietario.

## Requisitos
- GitHub CLI instalado: https://cli.github.com/
- Ejecutar `gh auth login --scopes project` (o `gh auth refresh -s project` si ya tienes sesión activa) y autorizar el acceso al repositorio y Projects.
- Cuenta con permiso de edición en el Project #2.

## Ejecución en Windows PowerShell

Desde la raíz del repositorio:

```powershell
gh auth status
.\scripts\import-issues-to-project2.ps1
```

## Ejecución en Linux / macOS (Bash)

Desde la raíz del repositorio:

```bash
gh auth status
chmod +x scripts/import-issues-to-project2.sh
./scripts/import-issues-to-project2.sh
```

El script añade las issues HU-001 a HU-029 al Project #2. Es idempotente en el sentido práctico: si una issue ya está asociada, GitHub CLI puede informar que ya existe; no elimina ni modifica issues. Si se interrumpe, volver a ejecutarlo y verificar el tablero.

## Verificación
Abrir https://github.com/users/joinercantillo/projects/2 y comprobar:
- 29 elementos, HU-001..HU-029.
- HU-001..HU-024 clasificadas como MVP.
- HU-025..HU-029 clasificadas como Post-MVP.
- Revisar y completar campos de Status, Priority, Estimate, Sprint y Assignee según los campos existentes en el Project.

## Nota
No se afirma que las issues ya estén dentro del Project hasta que el script se ejecute con una cuenta autorizada y se verifique el resultado en GitHub.
