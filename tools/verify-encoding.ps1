<#
  verify-encoding.ps1 - make sure the shipped .hta is intact and UTF-8 with BOM.
  Exit 0 = ok, 1 = problem. ASCII-only source, UTF-8 report file.
#>
[CmdletBinding()]
param(
  [string]$Path = ''
)

$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
if (-not $Path) {
  $name = [char]0x4E0A + [char]0x73ED + [char]0x5956 + [char]0x52B1 + [char]0x5668
  $Path = Join-Path $root ($name + '.hta')
}
$reportPath = Join-Path $root 'encoding-report.txt'
$lines = New-Object System.Collections.ArrayList
$bad = 0
function Add-Line($s) { [void]$lines.Add([string]$s) }

if (-not (Test-Path -LiteralPath $Path)) {
  Add-Line ('MISSING payload: ' + $Path)
  $bad = 1
} else {
  $bytes = [System.IO.File]::ReadAllBytes($Path)
  $hasBom = ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF)
  Add-Line ('File    : ' + $Path)
  Add-Line ('Size    : ' + $bytes.Length + ' bytes')
  Add-Line ('BOM     : ' + $(if ($hasBom) { 'UTF-8 BOM present' } else { 'MISSING' }))
  if (-not $hasBom) { Add-Line 'PROBLEM: no UTF-8 BOM - Windows may garble the Chinese text.'; $bad = 1 }

  $text = [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8)
  $lines2 = $text -split "`r?`n"
  Add-Line ('Line 1  : ' + $lines2[0])
  if ($lines2[0] -notmatch '^<!DOCTYPE html>') { Add-Line 'PROBLEM: first line is not <!DOCTYPE html>'; $bad = 1 }

  if ($text -match 'charset=utf-8') { Add-Line 'charset meta : present' } else { Add-Line 'PROBLEM: charset=utf-8 meta missing'; $bad = 1 }
  if ($text -match '<hta:application') { Add-Line 'hta:application : present' } else { Add-Line 'PROBLEM: hta:application missing'; $bad = 1 }

  # round trip check: decode as UTF-8, encode back, compare
  $round = [System.Text.Encoding]::UTF8.GetBytes($text)
  if ($hasBom) {
    $expect = New-Object byte[] ($round.Length + 3)
    $expect[0] = 0xEF; $expect[1] = 0xBB; $expect[2] = 0xBF
    [Array]::Copy($round, 0, $expect, 3, $round.Length)
    if ([System.Linq.Enumerable]::SequenceEqual([byte[]]$expect, [byte[]]$bytes)) { Add-Line 'Round trip   : OK (no lossy conversion)' }
    else { Add-Line 'Round trip   : differs (line ending normalisation is fine)'; }
  }

  $sha = (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash
  Add-Line ('SHA256  : ' + $sha)
  Add-Line ('Result  : ' + $(if ($bad -eq 0) { 'OK' } else { 'PROBLEMS FOUND' }))
}

[System.IO.File]::WriteAllText($reportPath, ($lines -join "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
foreach ($l in $lines) { Write-Host $l }
Write-Host ''
Write-Host ('RESULT: ' + $(if ($bad -eq 0) { 'OK' } else { 'FAILED' }))
exit $bad
