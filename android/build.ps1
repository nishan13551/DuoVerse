param(
 [string]$Jar="$env:ANDROID_HOME\platforms\android-35\android.jar",
 [string]$Key="$HOME\.android\debug.keystore"
)
$ErrorActionPreference='Stop'
$bt="$env:ANDROID_HOME\build-tools\35.0.0"
function Invoke-BuildStep($tool) {
 & $tool @args
 if ($LASTEXITCODE -ne 0) { throw "$tool failed" }
}
Push-Location "$PSScriptRoot\.."
try {
 $out='build/'+[guid]::NewGuid().ToString()
 New-Item -ItemType Directory -Force "$out/classes","$out/dex" | Out-Null
 $libraries=@{
  'nanohttpd'='DE864C47818157141A24C9ACB36DF0C47D7BF15B7FF48C90610F3EB4E5DF0E58'
  'nanohttpd-websocket'='8F81A852052B62DEE7BB85C232E367369C3AC25FBC59FB62151E56A31AA3BB8A'
 }
 $jars=foreach($name in $libraries.Keys) {
  $path="build/$name-2.3.1.jar"
  if (!(Test-Path $path)) {
   Invoke-WebRequest "https://repo.maven.apache.org/maven2/org/nanohttpd/$name/2.3.1/$name-2.3.1.jar" -OutFile $path
  }
  if ((Get-FileHash $path).Hash -ne $libraries[$name]) { throw "Checksum mismatch for $path" }
  (Resolve-Path $path).Path
 }
 Invoke-BuildStep node bundle.js "$out/assets"
 Invoke-BuildStep node node_modules/esbuild/bin/esbuild android/engine.js --inject:android/compat.js --bundle --minify --target=es2020 --outfile="$out/assets/engine.js"
 Get-Content android/NanoHTTPD-LICENSE.txt | Add-Content "$out/assets/licenses.txt"
 Invoke-BuildStep "$bt\aapt.exe" package -f -M android/AndroidManifest.xml -S android/res -A "$out/assets" -I $Jar -F "$out/base.apk"
 Invoke-BuildStep "$env:JAVA_HOME\bin\javac.exe" -encoding UTF-8 --release 8 -classpath ((@($Jar)+$jars) -join [IO.Path]::PathSeparator) -d "$out/classes" (Get-ChildItem android/src/*.java).FullName
 $classes=(Get-ChildItem "$out/classes" -Recurse -Filter *.class).FullName
 Invoke-BuildStep "$env:JAVA_HOME\bin\java.exe" -cp "$bt/lib/d8.jar" com.android.tools.r8.D8 --lib $Jar --min-api 26 --output "$out/dex" @classes @jars
 Push-Location "$out/dex"
 try {Invoke-BuildStep "$bt\aapt.exe" add ../base.apk classes.dex} finally {Pop-Location}
 Invoke-BuildStep "$bt\zipalign.exe" -f 4 "$out/base.apk" "$out/aligned.apk"
 Invoke-BuildStep "$bt\apksigner.bat" sign --ks $Key --ks-pass env:DUO_STORE_PASS --out build/DuoVerse.apk "$out/aligned.apk"
 Invoke-BuildStep "$bt\apksigner.bat" verify --verbose build/DuoVerse.apk
} finally {Pop-Location}
