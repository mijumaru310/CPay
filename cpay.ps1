$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$localDir = Join-Path $PSScriptRoot ".local"
$npmDir = Join-Path $localDir "npm-11.6.2"
$cli = Join-Path $npmDir "bin/npm-cli.js"
$node = (node -p "process.execPath")
if (!$node) { throw "Node.js required" }
foreach ($folder in @($npmDir, "$localDir/tmp", "$localDir/cache")) {
    New-Item -ItemType Directory -Force -Path $folder | Out-Null
}
$env:PATH = "$localDir;$(Split-Path $node);$env:PATH"
$env:TEMP = $env:TMP = "$localDir/tmp"
$env:npm_config_cache = "$localDir/cache"
$env:npm_config_userconfig = "$localDir/npmrc"
$env:npm_config_update_notifier = "false"
$env:NEXT_TELEMETRY_DISABLED = "1"
$env:NEXT_CACHE_DIR = "$localDir/next"
$env:FIREBASE_EMULATORS_PATH = "$localDir/emulators"
if (!(Test-Path -LiteralPath $cli)) {
    $archive = "$localDir/npm.tgz"
    curl.exe -fsSL https://registry.npmjs.org/npm/-/npm-11.6.2.tgz -o $archive
    if ($LASTEXITCODE) { throw "npm download failed" }
    $sha = [Security.Cryptography.SHA512]::Create()
    $hash = [Convert]::ToBase64String($sha.ComputeHash([IO.File]::ReadAllBytes($archive)))
    if ($hash -ne "7iKzNfy8lWYs3zq4oFPa8EXZz5xt9gQNKJZau3B1ErLBb6bF7sBJ00x09485DOvRT2l5Gerbl3VlZNT57MxJVA==") { throw "npm checksum mismatch" }
    tar.exe -xzf $archive -C $npmDir --strip-components 1
    if ($LASTEXITCODE) { throw "npm extraction failed" }
}
[IO.File]::WriteAllText("$localDir/npm.cmd", '@node "%~dp0npm-11.6.2/bin/npm-cli.js" %*')
$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8185'
$env:GCLOUD_PROJECT = 'demo-cpay'
& $node $cli @args
exit $LASTEXITCODE

