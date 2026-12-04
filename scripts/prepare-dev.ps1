<#
.SYNOPSIS
Create only a new repository-local disposable HA configuration. Never start HA.
#>
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$workspaceRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$devRoot = [IO.Path]::GetFullPath((Join-Path $workspaceRoot '.ha-cem-dev'))
if (-not $devRoot.StartsWith($workspaceRoot + [IO.Path]::DirectorySeparatorChar)) {
    throw 'Disposable configuration must stay inside the workspace.'
}
foreach ($path in @($workspaceRoot, $devRoot, (Join-Path $devRoot 'config'))) {
    if ((Test-Path -LiteralPath $path) -and
        ((Get-Item -LiteralPath $path).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "Refusing linked configuration directory: $path"
    }
}
$configRoot = Join-Path $devRoot 'config'
$configuration = Join-Path $configRoot 'configuration.yaml'
if (Test-Path -LiteralPath $configRoot) {
    throw 'Disposable configuration already exists. Reuse it or select another workspace; nothing was overwritten.'
}
New-Item -ItemType Directory -Path $configRoot | Out-Null
@'
# Disposable synthetic instance. No default_config, recorder or network discovery.
homeassistant:
  name: HA-CEM Disposable M0
  latitude: 0
  longitude: 0
  elevation: 0
  time_zone: UTC
  unit_system: metric
  country: US
http:
  server_host: 0.0.0.0
  server_port: 8123
frontend:
config:
api:
logger:
  default: warning
'@ | Set-Content -LiteralPath $configuration -Encoding utf8
'Repository-local disposable HA only.' | Set-Content -LiteralPath (Join-Path $devRoot 'DISPOSABLE_ONLY') -Encoding utf8
Write-Output 'Prepared .ha-cem-dev/config. No container was started.'
