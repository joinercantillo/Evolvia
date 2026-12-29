# EVOLVIA — importar HU-001..HU-033 al GitHub Project #2
# Requisitos: GitHub CLI (gh) instalado y autenticado con permiso para editar Projects.
# Ejecutar desde PowerShell: .\scripts\import-issues-to-project2.ps1
$ErrorActionPreference = "Stop"
$Owner = "joinercantillo"
$ProjectNumber = 2
$IssueUrls = @(
  "https://github.com/joinercantillo/Evolvia/issues/1",
  "https://github.com/joinercantillo/Evolvia/issues/2",
  "https://github.com/joinercantillo/Evolvia/issues/3",
  "https://github.com/joinercantillo/Evolvia/issues/4",
  "https://github.com/joinercantillo/Evolvia/issues/5",
  "https://github.com/joinercantillo/Evolvia/issues/6",
  "https://github.com/joinercantillo/Evolvia/issues/7",
  "https://github.com/joinercantillo/Evolvia/issues/8",
  "https://github.com/joinercantillo/Evolvia/issues/9",
  "https://github.com/joinercantillo/Evolvia/issues/10",
  "https://github.com/joinercantillo/Evolvia/issues/11",
  "https://github.com/joinercantillo/Evolvia/issues/12",
  "https://github.com/joinercantillo/Evolvia/issues/13",
  "https://github.com/joinercantillo/Evolvia/issues/14",
  "https://github.com/joinercantillo/Evolvia/issues/15",
  "https://github.com/joinercantillo/Evolvia/issues/16",
  "https://github.com/joinercantillo/Evolvia/issues/17",
  "https://github.com/joinercantillo/Evolvia/issues/18",
  "https://github.com/joinercantillo/Evolvia/issues/19",
  "https://github.com/joinercantillo/Evolvia/issues/20",
  "https://github.com/joinercantillo/Evolvia/issues/21",
  "https://github.com/joinercantillo/Evolvia/issues/22",
  "https://github.com/joinercantillo/Evolvia/issues/23",
  "https://github.com/joinercantillo/Evolvia/issues/24",
  "https://github.com/joinercantillo/Evolvia/issues/25",
  "https://github.com/joinercantillo/Evolvia/issues/26",
  "https://github.com/joinercantillo/Evolvia/issues/27",
  "https://github.com/joinercantillo/Evolvia/issues/28",
  "https://github.com/joinercantillo/Evolvia/issues/29",
  "https://github.com/joinercantillo/Evolvia/issues/57",
  "https://github.com/joinercantillo/Evolvia/issues/58",
  "https://github.com/joinercantillo/Evolvia/issues/59",
  "https://github.com/joinercantillo/Evolvia/issues/60"
)
# Confirmar autenticación y acceso al proyecto antes de modificarlo.
gh auth status
Write-Host "Añadiendo $($IssueUrls.Count) historias de EVOLVIA al Project #$ProjectNumber..."
foreach ($Url in $IssueUrls) {
  Write-Host "Añadiendo $Url"
  gh project item-add $ProjectNumber --owner $Owner --url $Url
  if ($LASTEXITCODE -ne 0) { throw "Falló la importación de $Url. Corrige permisos/autenticación y vuelve a ejecutar; los elementos ya añadidos no se eliminan." }
}
Write-Host "Importación completada. Verifica las $($IssueUrls.Count) historias en https://github.com/users/$Owner/projects/$ProjectNumber"
