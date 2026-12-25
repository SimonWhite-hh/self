param(
  [string]$SdkRoot = $env:ANDROID_HOME,
  [string]$BuildToolsVersion = '35.0.0',
  [string]$PlatformJar,
  [string]$BuildToolsPath
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
if (!$PlatformJar -or !$BuildToolsPath) {
  if (!$SdkRoot) { $SdkRoot = $env:ANDROID_SDK_ROOT }
  if (!$SdkRoot) { throw 'Set ANDROID_HOME or supply both SDK paths.' }
  if (!$PlatformJar) { $PlatformJar = Join-Path $SdkRoot 'platforms/android-35/android.jar' }
  if (!$BuildToolsPath) { $BuildToolsPath = Join-Path $SdkRoot "build-tools/$BuildToolsVersion" }
}
$PlatformJar = (Resolve-Path -LiteralPath $PlatformJar).Path
$BuildToolsPath = (Resolve-Path -LiteralPath $BuildToolsPath).Path
$javac = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin/javac.exe' } else { 'javac.exe' }
$work = Join-Path $PSScriptRoot ('.tools/build-' + [guid]::NewGuid())
$assets = Join-Path $work 'assets'
$classes = Join-Path $work 'classes'
$output = Join-Path $PSScriptRoot 'out'
New-Item -ItemType Directory -Force $assets,$classes,$output | Out-Null
Push-Location $PSScriptRoot
try {
  Copy-Item -Path index.html,style.css,growth.css,*.js,XLSX-LICENSE.txt -Destination $assets
  & "$BuildToolsPath/aapt2.exe" compile --dir res -o "$work/resources.zip"
  & "$BuildToolsPath/aapt2.exe" link "$work/resources.zip" -I $PlatformJar --manifest AndroidManifest.xml -A $assets -o "$work/base.apk"
  & $javac -encoding UTF-8 --release 11 -classpath $PlatformJar -d $classes Main.java IntroView.java Biometrics.java Alarm.java
  $compiled = (Get-ChildItem $classes -Recurse -Filter '*.class').FullName
  & "$BuildToolsPath/d8.bat" --min-api 28 --lib $PlatformJar --output $work $compiled
  Push-Location $work
  try { & "$BuildToolsPath/aapt.exe" add base.apk classes.dex }
  finally { Pop-Location }
  & "$BuildToolsPath/zipalign.exe" -f 4 "$work/base.apk" "$output/self-unsigned.apk"
  Write-Output "$output/self-unsigned.apk"
} finally {
  Pop-Location
}
