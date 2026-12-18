param([switch]$FilesOnly)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
# Keep CLI logs and settings separate. This command only lists local files.
$env:CLOUDSDK_CONFIG = Join-Path $PSScriptRoot '.local/gcloud-check'
$env:CLOUDSDK_CORE_DISABLE_USAGE_REPORTING = 'true'
$env:CLOUDSDK_COMPONENT_MANAGER_DISABLE_UPDATE_CHECK = 'true'
$roots = @('Dockerfile', '.dockerignore', 'package.json', 'package-lock.json',
           'postcss.config.mjs', 'tsconfig.json')
$tracked = @(git -c core.quotePath=false ls-files -- src public)
if ($LASTEXITCODE -ne 0 -or !$tracked.Count) { throw 'Cannot read Git manifest' }
$expected = $roots + $tracked
$files = @(gcloud.cmd meta list-files-for-upload)
if ($LASTEXITCODE -ne 0 -or !$files.Count) { throw 'Cannot enumerate upload files' }
$files = @($files | ForEach-Object { $_.Replace('\','/') })
if (Compare-Object $expected $files -CaseSensitive) {
    throw 'Upload mismatch. Check git status, tracked src/public and .gcloudignore.'
}
foreach ($file in $files) {
    if ($file -match '(^|/)(\.env[^/]*|\.git|\.local|node_modules|credentials[^/]*|[^/]*service[-_]?account[^/]*|[^/]+\.(pem|p12|pfx|key|log))($|/)') {
        throw 'Forbidden file in upload list'
    }
    if ((Get-Item -LiteralPath $file -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw 'Links are not allowed in upload files'
    }
}
Write-Host "PASS: $($files.Count) upload paths checked locally"
if ($FilesOnly) { exit 0 }
foreach ($task in @('check','integration','e2e')) {
    & .\cpay.cmd run $task
    if ($LASTEXITCODE -ne 0) { throw "Failed: $task" }
}
& .\cpay.cmd run e2e -- --natural
if ($LASTEXITCODE -ne 0) { throw 'Natural end test failed' }
node tests/local-services.mjs start
if ($LASTEXITCODE -ne 0) { throw 'Production smoke test failed' }
Write-Host 'PASS: local preflight only. No deployment performed.'
