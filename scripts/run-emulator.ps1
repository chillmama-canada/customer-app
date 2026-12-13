<#
.SYNOPSIS
  Start the Pixel 10 Android emulator, install the Chillmama customer app, and open it.

.DESCRIPTION
  1. Starts the "Pixel_10" emulator (or reuses it if it is already running).
  2. Waits until Android has finished booting.
  3. Installs the release APK (unless -SkipInstall).
  4. Launches the app.

  APK used, in this order (unless -Apk is given):
    - android\app\build\outputs\apk\release\app-release.apk  (latest local build)
    - chillmama-customer-release.apk on your Desktop

.EXAMPLE
  .\scripts\run-emulator.ps1
.EXAMPLE
  .\scripts\run-emulator.ps1 -Apk "C:\path\to\app.apk"
.EXAMPLE
  .\scripts\run-emulator.ps1 -SkipInstall      # just open the app that is already installed
.EXAMPLE
  .\scripts\run-emulator.ps1 -Gpu host         # faster graphics, if your PC is not busy
#>
param(
    [string]$Apk,
    [string]$Avd = 'Pixel_10',
    # swiftshader_indirect = software graphics. Slower, but the screen keeps updating
    # even when the PC is busy (host GPU mode froze the display during builds).
    [ValidateSet('swiftshader_indirect', 'host', 'auto')]
    [string]$Gpu = 'swiftshader_indirect',
    [switch]$SkipInstall,
    # Uninstall first (wipes app data / login). Needed only if the installed app was signed with a different key.
    [switch]$Reinstall,
    [switch]$ColdBoot,
    [int]$BootTimeoutSec = 300
)

# 'Continue': adb prints normal status (e.g. "device offline" while booting) on stderr,
# and Windows PowerShell 5.1 would abort on that under 'Stop'. Every step checks its own result.
$ErrorActionPreference = 'Continue'
$Package  = 'ca.chillmama.customer'
$Activity = "$Package/.MainActivity"
$RepoRoot = Split-Path -Parent $PSScriptRoot

function Write-Step($msg) { Write-Host "==> $msg" -ForegroundColor Cyan }
function Stop-WithError($msg) { Write-Host "ERROR: $msg" -ForegroundColor Red; exit 1 }

# --- Locate the Android SDK ---------------------------------------------------
$sdk = $null
foreach ($c in @($env:ANDROID_HOME, $env:ANDROID_SDK_ROOT, (Join-Path $env:LOCALAPPDATA 'Android\Sdk'))) {
    if ($c -and (Test-Path (Join-Path $c 'platform-tools\adb.exe'))) { $sdk = $c; break }
}
if (-not $sdk) { Stop-WithError 'Android SDK not found. Install Android Studio or set ANDROID_HOME.' }
$adb      = Join-Path $sdk 'platform-tools\adb.exe'
$emulator = Join-Path $sdk 'emulator\emulator.exe'
if (-not (Test-Path $emulator)) { Stop-WithError "Emulator not found at $emulator (install 'Android Emulator' in the SDK Manager)." }

$avds = & $emulator -list-avds
if ($avds -notcontains $Avd) {
    Stop-WithError "No emulator named '$Avd'. Available: $($avds -join ', '). Create it in Android Studio > Device Manager."
}

# --- Pick the APK --------------------------------------------------------------
if (-not $SkipInstall) {
    if (-not $Apk) {
        $candidates = @(
            (Join-Path $RepoRoot 'android\app\build\outputs\apk\release\app-release.apk'),
            (Join-Path ([Environment]::GetFolderPath('Desktop')) 'chillmama-customer-release.apk')
        )
        $Apk = $candidates | Where-Object { Test-Path $_ } |
            Sort-Object { (Get-Item $_).LastWriteTime } -Descending | Select-Object -First 1
    }
    if (-not $Apk -or -not (Test-Path $Apk)) {
        Stop-WithError 'No APK found. Build one first, or pass -Apk "C:\path\to\app.apk".'
    }
    $Apk = (Resolve-Path $Apk).Path
    Write-Host "APK: $Apk ($((Get-Item $Apk).LastWriteTime))"
}

# --- Find or start the emulator ------------------------------------------------
& $adb start-server | Out-Null

function Get-RunningAvdSerial {
    $lines = & $adb devices | Select-Object -Skip 1
    foreach ($l in $lines) {
        if ($l -match '^(emulator-\d+)\s+(device|offline)') {
            $serial = $Matches[1]
            $name = (& $adb -s $serial emu avd name 2>$null | Select-Object -First 1)
            if ($name -and $name.Trim() -eq $Avd) { return $serial }
        }
    }
    return $null
}

$serial = Get-RunningAvdSerial
if ($serial) {
    Write-Step "Emulator '$Avd' already running ($serial)"
} else {
    Write-Step "Starting emulator '$Avd' (gpu: $Gpu)"
    $emuArgs = @('-avd', $Avd, '-gpu', $Gpu, '-no-boot-anim')
    if ($ColdBoot) { $emuArgs += '-no-snapshot-load' }
    Start-Process -FilePath $emulator -ArgumentList $emuArgs -WindowStyle Minimized | Out-Null

    $deadline = (Get-Date).AddSeconds(60)
    while (-not $serial -and (Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 2
        $serial = Get-RunningAvdSerial
    }
    if (-not $serial) { Stop-WithError 'Emulator did not appear in adb within 60 seconds.' }
    Write-Host "Emulator is $serial"
}

# --- Wait for boot -------------------------------------------------------------
Write-Step 'Waiting for Android to finish booting'
$deadline = (Get-Date).AddSeconds($BootTimeoutSec)
while ($true) {
    $booted = (& $adb -s $serial shell getprop sys.boot_completed 2>$null | Out-String).Trim()
    if ($booted -eq '1') { break }
    if ((Get-Date) -gt $deadline) { Stop-WithError "Emulator did not finish booting within $BootTimeoutSec seconds." }
    Write-Host '.' -NoNewline
    Start-Sleep -Seconds 3
}
Write-Host ''
& $adb -s $serial shell input keyevent KEYCODE_WAKEUP | Out-Null
& $adb -s $serial shell wm dismiss-keyguard 2>$null | Out-Null

# --- Install -------------------------------------------------------------------
if (-not $SkipInstall) {
    if ($Reinstall) {
        Write-Step "Uninstalling $Package (app data will be cleared)"
        & $adb -s $serial uninstall $Package 2>$null | Out-Null
    }
    Write-Step 'Installing APK (about a minute for a 100 MB APK)'
    $out = (& $adb -s $serial install -r $Apk 2>&1 | Out-String)
    if ($out -notmatch 'Success') {
        Write-Host $out
        if ($out -match 'UPDATE_INCOMPATIBLE|signatures do not match') {
            Stop-WithError 'The app on the emulator was signed with a different key. Run again with -Reinstall.'
        }
        Stop-WithError 'APK install failed.'
    }
    Write-Host 'Installed.'
} else {
    $installed = (& $adb -s $serial shell pm list packages $Package | Out-String)
    if ($installed -notmatch [regex]::Escape("package:$Package")) {
        Stop-WithError "$Package is not installed on the emulator. Run without -SkipInstall."
    }
}

# --- Launch --------------------------------------------------------------------
Write-Step 'Opening the Chillmama customer app'
& $adb -s $serial shell am force-stop $Package | Out-Null
$start = (& $adb -s $serial shell am start -W -n $Activity 2>&1 | Out-String)
if ($start -match 'Error') { Write-Host $start; Stop-WithError 'Could not start the app.' }

Write-Host ''
Write-Host "Done. The app is open in the '$Avd' emulator window." -ForegroundColor Green
Write-Host "To watch the app's JavaScript logs: & `"$adb`" -s $serial logcat ReactNativeJS:V *:S"
