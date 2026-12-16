$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (!(Test-Path 'node_modules/next/package.json')) {
  & "$PSScriptRoot/cpay.cmd" ci --no-fund --no-audit
  if ($LASTEXITCODE) {throw "Dependency installation failed"}
}
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$PSScriptRoot/emulator.ps1" setup
if ($LASTEXITCODE) {throw "Emulator setup failed"}
if (!$env:CPAY_ADMIN_PASSWORD) {
  $pass = Read-Host 'Set admin password for this local session' -AsSecureString
  if (!$pass.Length) {throw "Password required"}
  $env:CPAY_ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', $pass).Password
}
& "$PSScriptRoot/cpay.cmd" run local
exit $LASTEXITCODE