<#
  setup.ps1 - Install and launch office-rewarder
  ASCII-only source (see doctor.ps1 for the reason); human readable output goes
  to a UTF-8 log file.

  Usage:
    powershell -ExecutionPolicy Bypass -File tools\setup.ps1
    powershell -ExecutionPolicy Bypass -File tools\setup.ps1 -NoLaunch
    powershell -ExecutionPolicy Bypass -File tools\setup.ps1 -Target D:\Tools\Rewarder
#>
[CmdletBinding()]
param(
  [string]$Target = '',
  [switch]$NoLaunch
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$name = [char]0x4E0A + [char]0x73ED + [char]0x5956 + [char]0x52B1 + [char]0x5668
$src  = Join-Path $root ($name + '.hta')
$logPath = Join-Path $root 'setup-log.txt'
$lines = New-Object System.Collections.ArrayList
function Add-Line($s) { [void]$lines.Add([string]$s) }

try {
  # ---------------------------------------------------------- 1. locate
  if (-not (Test-Path -LiteralPath $src)) {
    throw ('payload not found: ' + $src)
  }
  Add-Line ('Payload   : ' + $src)

  $candidates = @()
  if ($Target) {
    $candidates += $Target
  } else {
    $desk = [Environment]::GetFolderPath('Desktop')
    if (-not $desk) { $desk = Join-Path $env:USERPROFILE 'Desktop' }
    $candidates += $desk
    $candidates += (Join-Path $env:LOCALAPPDATA 'OfficeRewarder')
    $candidates += (Join-Path $env:USERPROFILE 'Documents')
    $candidates += (Join-Path $root 'installed')
  }
  $dest = ''
  foreach ($cand in $candidates) {
    if (-not $cand) { continue }
    try {
      if (-not (Test-Path -LiteralPath $cand)) {
        New-Item -ItemType Directory -Force -Path $cand | Out-Null
      }
      $probe = Join-Path $cand ('.ortw_' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.tmp')
      [System.IO.File]::WriteAllText($probe, 'x')
      Remove-Item -LiteralPath $probe -Force -ErrorAction SilentlyContinue
      $dest = Join-Path $cand ($name + '.hta')
      Add-Line ('Target    : ' + $dest + '  (writable)')
      break
    } catch {
      Add-Line ('Target    : ' + $cand + '  (not writable, trying next)')
    }
  }
  if (-not $dest) { throw 'no writable target directory found' }

  # ------------------------------------------------- 2. encoding repair
  $bytes = [System.IO.File]::ReadAllBytes($src)
  $hasBom = ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF)
  if ($hasBom) {
    Add-Line 'Encoding  : UTF-8 BOM already present'
  } else {
    $text = [System.Text.Encoding]::UTF8.GetString($bytes)
    [System.IO.File]::WriteAllText($src, $text, (New-Object System.Text.UTF8Encoding($true)))
    Add-Line 'Encoding  : UTF-8 BOM was missing and has been added'
  }

  # --------------------------------------------------------- 3. install
  $installed = $false
  foreach ($cand in $candidates) {
    if (-not $cand) { continue }
    try {
      $try = Join-Path $cand ($name + '.hta')
      $srcFull = [System.IO.Path]::GetFullPath($src)
      $tryFull = [System.IO.Path]::GetFullPath($try)
      if ($srcFull -eq $tryFull) {
        $dest = $try
        $installed = $true
        Add-Line ('Target    : ' + $dest + '  (already in place)')
        break
      }
      Copy-Item -LiteralPath $src -Destination $try -Force -ErrorAction Stop
      $dest = $try
      $installed = $true
      Add-Line ('Target    : ' + $dest + '  (installed here)')
      break
    } catch {
      Add-Line ('Target    : ' + $cand + '  (copy failed, trying next)')
    }
  }
  if (-not $installed) { throw 'copy failed to every candidate directory' }
  Add-Line 'Installed : yes'

  # ------------------------------------------- 4. remove mark of the web
  try {
    Unblock-File -LiteralPath $dest -ErrorAction SilentlyContinue
    Add-Line 'Unblocked : yes (removed mark-of-the-web)'
  } catch {
    Add-Line 'Unblocked : skipped (file was not marked as downloaded)'
  }

  # ------------------------------------------------------------ 5. hash
  $sha = (Get-FileHash -LiteralPath $dest -Algorithm SHA256).Hash
  Add-Line ('SHA256    : ' + $sha)

  # ---------------------------------------------------------- 6. launch
  $result = 'INSTALLED'
  if (-not $NoLaunch) {
    $mshta = Join-Path $env:WINDIR 'System32\mshta.exe'
    if (-not (Test-Path -LiteralPath $mshta)) {
      Add-Line 'Launch    : mshta.exe not found'
      $result = 'INSTALLED-NOT-LAUNCHED'
    } else {
      $before = @(Get-Process mshta -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)
      try {
        Start-Process -FilePath $mshta -ArgumentList ('"' + $dest + '"') | Out-Null
        Start-Sleep -Seconds 3
        $after = @(Get-Process mshta -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)
        $new = @($after | Where-Object { $before -notcontains $_ })
        if ($new.Count -gt 0) {
          Add-Line ('Launch    : mshta.exe PID ' + ($new -join ',') + ' is running')
          $result = 'LAUNCHED'
        } else {
          Add-Line 'Launch    : no new mshta.exe process detected'
          $result = 'INSTALLED-NOT-LAUNCHED'
        }
      } catch {
        Add-Line ('Launch    : failed - ' + $_.Exception.Message)
        $result = 'INSTALLED-NOT-LAUNCHED'
      }
    }
  }

  Add-Line ''
  Add-Line 'User steps:'
  Add-Line ('  1. open ' + $dest)
  Add-Line '  2. click the "settings" button (top right) and fill in your salary and hours'
  Add-Line '  3. drag the title bar to move the window; "pin" keeps it on top'
  Add-Line ('  settings file: %LOCALAPPDATA%\OfficeRewarder\rewarder.json')
}
catch {
  Add-Line ('ERROR     : ' + $_.Exception.Message)
  $result = 'FAILED'
}

$header = @('office-rewarder setup log', ('Generated : ' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss')), '')
$all = $header + $lines
[System.IO.File]::WriteAllText($logPath, ($all -join "`r`n"), (New-Object System.Text.UTF8Encoding($false)))

Write-Host ''
foreach ($l in $lines) { Write-Host $l }
Write-Host ''
Write-Host ('Log: ' + $logPath)
Write-Host ('RESULT: ' + $result)
if ($result -eq 'FAILED') { exit 2 }
if ($result -eq 'INSTALLED-NOT-LAUNCHED') { exit 1 }
exit 0
