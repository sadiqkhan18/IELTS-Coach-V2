$ErrorActionPreference = 'Stop'

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$sourceRoot = 'D:\IELTS-COACH-V2-MODELS'
$runtimeRoot = Join-Path $projectRoot 'storage\models\phase06_runtime'
$archives = @{
  early_warning = 'early_warning_v2_20261226_211750.zip'
  pronunciation = 'pronunciation_v2_20261227_071540.zip'
  writing = 'writing_v2_20261227_080803.zip'
}

if (-not (Test-Path -LiteralPath $sourceRoot)) { throw "Missing model archive directory: $sourceRoot" }
foreach ($name in $archives.Keys) {
  $archive = Join-Path $sourceRoot $archives[$name]
  if (-not (Test-Path -LiteralPath $archive)) { throw "Missing Phase 06 archive: $archive" }
  $destination = Join-Path $runtimeRoot $name
  New-Item -ItemType Directory -Path $destination -Force | Out-Null
  Expand-Archive -LiteralPath $archive -DestinationPath $destination -Force
  $manifest = Join-Path $destination 'model_manifest.json'
  if (-not (Test-Path -LiteralPath $manifest)) { throw "Archive $name has no model_manifest.json" }
}
Write-Output "Phase 06 research archives extracted to the Git-ignored runtime directory."
