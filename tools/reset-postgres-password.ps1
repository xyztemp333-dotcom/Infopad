# Sets a new password for the PostgreSQL admin user "postgres" when the old one is forgotten.
#
# For a moment PostgreSQL accepts your own Windows account instead of the password. Nobody else
# gets in, and the original settings are put back at the end. PostgreSQL's own tool asks for the
# new password. Your databases are not touched.
#
# -DataDir and -Port are only for trying this on a test server. They skip the Windows service.
param([string]$DataDir, [int]$Port = 5432)

$ErrorActionPreference = 'Stop'
$testing = [bool]$DataDir
$me = [Security.Principal.WindowsIdentity]::GetCurrent()
$isAdmin = ([Security.Principal.WindowsPrincipal]$me).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $testing -and -not $isAdmin) {
  Write-Host 'Windows will ask for permission, then a new window opens.'
  Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`""
  exit
}

$changed = $false
try {
  if ($testing) {
    $bin = "$env:ProgramFiles\PostgreSQL\17\bin"
  } else {
    $service = @(Get-CimInstance Win32_Service -Filter "Name LIKE 'postgresql%'")
    if ($service.Count -ne 1) { throw "Expected one PostgreSQL service but found $($service.Count)." }
    if ($service[0].State -ne 'Running') { throw "The $($service[0].Name) service is not running. Start it first." }
    if ($service[0].PathName -notmatch '^"?(?<bin>.+?)\\pg_ctl\.exe"?\s.*-D\s+"(?<data>[^"]+)"') { throw 'Could not find the PostgreSQL data folder.' }
    $bin = $Matches.bin
    $DataDir = $Matches.data
    $setting = Select-String -Path "$DataDir\postgresql.conf" -Pattern '^\s*port\s*=\s*(\d+)' | Select-Object -Last 1
    if ($setting) { $Port = [int]$setting.Matches[0].Groups[1].Value }
  }

  $hba = "$DataDir\pg_hba.conf"
  $ident = "$DataDir\pg_ident.conf"
  $hbaBefore = [IO.File]::ReadAllBytes($hba)
  $identBefore = [IO.File]::ReadAllBytes($ident)
  $windowsName = $me.Name.Split('\')[-1]

  function Set-Start($file, $line, $before) {
    [IO.File]::WriteAllBytes($file, [Text.Encoding]::UTF8.GetBytes("$line`r`n") + $before)
  }
  function Update-Server {
    & "$bin\pg_ctl.exe" reload -D $DataDir -s
    if ($LASTEXITCODE) { throw 'PostgreSQL did not reload its settings.' }
    Start-Sleep -Seconds 2
  }
  $login = "host=127.0.0.1 port=$Port user=postgres dbname=postgres connect_timeout=5"
  function Get-Fingerprint {
    $answer = & "$bin\psql.exe" $login -w -X -A -t -c "SELECT md5(coalesce(rolpassword, '')) FROM pg_authid WHERE rolname = 'postgres'"
    if ($LASTEXITCODE) { throw 'PostgreSQL did not accept your Windows account.' }
    $answer
  }

  $changed = $true
  Set-Start $ident "infopad_reset `"$windowsName`" postgres" $identBefore
  Set-Start $hba 'host all postgres 127.0.0.1/32 sspi include_realm=0 map=infopad_reset' $hbaBefore
  Update-Server

  $before = Get-Fingerprint
  Write-Host "`nChoose a new password for the PostgreSQL user `"postgres`". Nothing shows while you type.`n"
  for ($i = 0; $i -lt 3; $i++) {
    & "$bin\psql.exe" $login -w -X -c '\password postgres'
    if ((Get-Fingerprint) -ne $before) { $done = $true; break }
    Write-Host "The password was not changed. Try again.`n"
  }
  if (-not $done) { throw 'The password was not changed.' }
} catch {
  $problem = $_.Exception.Message
} finally {
  if ($changed) {
    try {
      [IO.File]::WriteAllBytes($hba, $hbaBefore)
      [IO.File]::WriteAllBytes($ident, $identBefore)
      $restored = $true
      Update-Server
      Write-Host "`nThe original PostgreSQL settings are back in place."
    } catch {
      if ($restored) { Write-Host "`nThe original settings files are back. Restart PostgreSQL so it reads them." }
      else { Write-Host "`nDelete the first line of $hba and $ident, then restart PostgreSQL. ($($_.Exception.Message))" }
    }
  }
}

if ($problem) { Write-Host "`n$problem" -ForegroundColor Red }
else { Write-Host "`nDone. Keep the new password somewhere safe, then run: node --run db:create" -ForegroundColor Green }
if (-not $testing) { Read-Host "`nPress Enter to close this window" | Out-Null }
