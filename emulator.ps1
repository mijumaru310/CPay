$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$dir = Join-Path $PSScriptRoot '.local/emulators'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
function Get-CpaySHA256($path) {
  $alg = [Security.Cryptography.SHA256]::Create()
  $stream = [IO.File]::OpenRead($path)
  try { return [BitConverter]::ToString($alg.ComputeHash($stream)).Replace('-', '') }
  finally { $stream.Dispose(); $alg.Dispose() }
}
function Get-VerifiedFile($url,$path,$sha) {
  if (!(Test-Path $path) -or (Get-CpaySHA256 $path) -ne $sha) {
    curl.exe --retry 2 -fsSL $url -o $path
    if ($LASTEXITCODE -or (Get-CpaySHA256 $path) -ne $sha) {throw "Failed verification: $path"}
  }
}
Get-VerifiedFile 'https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1%2B2/OpenJDK21U-jre_x64_windows_hotspot_21.0.13.1_2.zip' "$dir/jre.zip" 'e15ee1e54a5a3b38027a09cedfa87bc3348d7dd3ce50866dd3d9671d7fffc6c1'
Get-VerifiedFile 'https://storage.googleapis.com/firebase-preview-drop/emulator/cloud-firestore-emulator-v1.22.0.jar' "$dir/firestore.jar" '9b6498b7f62714d67f48f59b3818883cd682dbcd46b9f59511de81c97bb5166c'
if (!(Test-Path "$dir/jre/bin/java.exe")) {
  New-Item -ItemType Directory -Force -Path "$dir/jre" | Out-Null
  tar.exe -xf "$dir/jre.zip" -C "$dir/jre" --strip-components 1
  if ($LASTEXITCODE) {throw "JRE extraction failed"}
}
if ($args[0] -eq "setup") {exit 0}
Set-Location $dir
& "$dir/jre/bin/java.exe" "-Duser.home=$dir" "-Djava.io.tmpdir=$dir" -jar "$dir/firestore.jar" --host 127.0.0.1 --port 8185 --project_id demo-cpay --rules "$PSScriptRoot/firestore.rules"
exit $LASTEXITCODE