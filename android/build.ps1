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
 Invoke-BuildStep node bundle.js "$out/assets"
 Invoke-BuildStep "$bt\aapt.exe" package -f -M android/AndroidManifest.xml -S android/res -A "$out/assets" -I $Jar -F "$out/base.apk"
 Invoke-BuildStep "$env:JAVA_HOME\bin\javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath $Jar -d "$out/classes" android/src/MainActivity.java android/src/Discovery.java
 $classes=(Get-ChildItem "$out/classes" -Recurse -Filter *.class).FullName
 Invoke-BuildStep "$env:JAVA_HOME\bin\java.exe" -cp "$bt/lib/d8.jar" com.android.tools.r8.D8 --lib $Jar --min-api 26 --output "$out/dex" @classes
 Push-Location "$out/dex"
 try {Invoke-BuildStep "$bt\aapt.exe" add ../base.apk classes.dex} finally {Pop-Location}
 Invoke-BuildStep "$bt\zipalign.exe" -f 4 "$out/base.apk" "$out/aligned.apk"
 Invoke-BuildStep "$bt\apksigner.bat" sign --ks $Key --ks-pass env:DUO_STORE_PASS --out build/DuoVerse.apk "$out/aligned.apk"
 Invoke-BuildStep "$bt\apksigner.bat" verify --verbose build/DuoVerse.apk
} finally {Pop-Location}
