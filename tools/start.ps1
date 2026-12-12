# Used by "Start InfoPad.cmd": closes leftover copies of InfoPad, starts it, and opens it in the browser.
# With -Check it only lists what it would close.
param([switch]$Check)

$root = Split-Path $PSScriptRoot
Set-Location $root

function Stop-WithMessage($text) {
  Write-Host "`n$text`n" -ForegroundColor Yellow
  exit 1
}
function Test-Port($port) {
  [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
}
# Only this project's own website and server. Other Node.js programs are left alone.
function Get-InfoPadProcess {
  $vite = [regex]::Escape("$root\node_modules\") + '.*vite\.js'
  Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object {
    $_.CommandLine -match $vite -or $_.CommandLine -match 'node(\.exe)?"?\s+(--watch\s+)?"?server[\\/]index\.js'
  }
}

$old = @(Get-InfoPadProcess)
if ($Check) {
  $old | Select-Object ProcessId, CommandLine | Format-List
  exit 0
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Stop-WithMessage 'Node.js was not found. Install it from https://nodejs.org, then try again.' }
$service = Get-Service 'postgresql*' -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $service) { Stop-WithMessage 'PostgreSQL is not installed, or its setup is still running. Let the setup finish, then try again.' }
if ($service.Status -ne 'Running') {
  Write-Host 'Starting the database. Choose Yes if Windows asks for permission.'
  try { Start-Process powershell -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList "-NoProfile -Command Start-Service '$($service.Name)'" } catch { }
  $service.Refresh()
  if ($service.Status -ne 'Running') { Stop-WithMessage "The database did not start. Open the Windows app called Services, right-click $($service.Name) and choose Start." }
}

if ($old.Count) {
  Write-Host 'Closing the copy of InfoPad that was still running.'
  $old | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep 2
}
foreach ($port in 3001, 5173) {
  if (Test-Port $port) { Stop-WithMessage "Another program is using port $port. Close it, or restart the computer, then try again." }
}

Write-Host 'Starting InfoPad. Keep this window open while you use it, and close it to stop InfoPad.'
$app = Start-Process node -ArgumentList '--run dev' -NoNewWindow -PassThru
$null = $app.Handle # so that the exit code can be read later
$until = (Get-Date).AddSeconds(60)
while (-not $app.HasExited -and (Get-Date) -lt $until -and -not ((Test-Port 3001) -and (Test-Port 5173))) { Start-Sleep 1 }
if ((Test-Port 3001) -and (Test-Port 5173)) { Start-Process 'http://localhost:5173' }
elseif (-not $app.HasExited) { Write-Host "`nInfoPad is taking long to start. Look for an error above." -ForegroundColor Yellow }
$app.WaitForExit()
exit $app.ExitCode
