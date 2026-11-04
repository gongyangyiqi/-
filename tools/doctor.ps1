<#
  doctor.ps1 - Environment check for office-rewarder
  ASCII-only source on purpose: Windows PowerShell 5.1 reads .ps1 as ANSI when
  there is no BOM, which would garble non-ASCII text. All human readable
  Chinese output is written to a UTF-8 report file instead.

  Usage:
    powershell -ExecutionPolicy Bypass -File tools\doctor.ps1
#>
[CmdletBinding()]
param(
  [switch]$SkipSelfTest
)

$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
$src  = Join-Path $root ([char]0x4E0A + [char]0x73ED + [char]0x5956 + [char]0x52B1 + [char]0x5668 + '.hta')
$reportPath = Join-Path $root 'doctor-report.txt'
$lines = New-Object System.Collections.ArrayList
$fixes = New-Object System.Collections.ArrayList
$blockers = New-Object System.Collections.ArrayList

function Add-Line($s) { [void]$lines.Add([string]$s) }
function Add-Fix($s) { [void]$fixes.Add([string]$s) }
function Add-Block($s) { [void]$blockers.Add([string]$s) }
function Zh([int[]]$cp) { -join ($cp | ForEach-Object { [char]$_ }) }

$REPORT_TITLE = 'office-rewarder environment report'
$READY  = 'READY'
$NEEDS  = 'NEEDS-FIX'
$BLOCK  = 'BLOCKED'

# ---------------------------------------------------------------- 1. system
Add-Line '=== 1. System ==='
$isWin = ($env:OS -eq 'Windows_NT')
Add-Line ('OS            : ' + $env:OS + '  (' + [System.Environment]::OSVersion.VersionString + ')')
Add-Line ('PSVersion     : ' + $PSVersionTable.PSVersion.ToString())
Add-Line ('PowerShell host: ' + $PSVersionTable.PSEdition)
Add-Line ('User          : ' + $env:USERNAME)
Add-Line ('Machine       : ' + $env:COMPUTERNAME)
if (-not $isWin) { Add-Block 'Not Windows: HTA cannot run here.' }

# ------------------------------------------------------- 2. mshta presence
Add-Line ''
Add-Line '=== 2. mshta.exe ==='
$mshta = Join-Path $env:WINDIR 'System32\mshta.exe'
if (Test-Path -LiteralPath $mshta) {
  Add-Line ('FOUND         : ' + $mshta)
  Add-Line ('Version       : ' + (Get-Item -LiteralPath $mshta).VersionInfo.FileVersion)
} else {
  Add-Line 'NOT FOUND'
  Add-Block 'mshta.exe missing: Windows HTA host is unavailable.'
}

# --------------------------------------- 3. live probe: can mshta run JS?
Add-Line ''
Add-Line '=== 3. Live probe (does mshta really execute script?) ==='
$probeDir = Join-Path $root '.doctor-tmp'
if (-not (Test-Path -LiteralPath $probeDir)) {
  try { New-Item -ItemType Directory -Force -Path $probeDir | Out-Null } catch { }
}
if (-not (Test-Path -LiteralPath $probeDir)) {
  $probeDir = Join-Path $env:TEMP ('ortprobe_' + [guid]::NewGuid().ToString('N').Substring(0, 8))
  New-Item -ItemType Directory -Force -Path $probeDir | Out-Null
}
Add-Line ('Probe dir : ' + $probeDir)
$probeOut = Join-Path $probeDir 'probe.txt'
$probeHta = Join-Path $probeDir 'probe.hta'

$probeHtml = @'
<html><head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8">
<title>PROBE</title>
<hta:application id="probe" applicationname="probe" border="thin" sysmenu="yes" showintaskbar="no" scrollbar="no"/>
</head><body><script>
window.setTimeout(function(){
var R=[];
function L(s){R.push(s);}
try{L('title='+document.title);}catch(e){L('title=ERR');}
try{window.localStorage.setItem('p','1');L('localStorage='+(window.localStorage.getItem('p')==='1'?'OK':'BAD'));window.localStorage.removeItem('p');}catch(e){L('localStorage=UNAVAILABLE');}
try{var f=new ActiveXObject('Scripting.FileSystemObject');L('fso=OK');}catch(e){L('fso=UNAVAILABLE');}
try{var s=new ActiveXObject('Shell.Application');L('shellApp=OK');}catch(e){L('shellApp=UNAVAILABLE');}
try{var w=new ActiveXObject('WScript.Shell');L('wscriptShell=OK');}catch(e){L('wscriptShell=UNAVAILABLE');}
try{var f=new ActiveXObject('Scripting.FileSystemObject');var t=f.OpenTextFile('__OUT__',2,true,-1);t.Write(R.join('\n'));t.Close();}catch(e){}
window.setTimeout(function(){window.close();},600);
},400);
</script></body></html>
'@
$probeHtml = $probeHtml.Replace('__OUT__', $probeOut.Replace('\', '/'))
[System.IO.File]::WriteAllText($probeHta, $probeHtml, (New-Object System.Text.UTF8Encoding($true)))

$probeRan = $false
try {
  Start-Process -FilePath $mshta -ArgumentList ('"' + $probeHta + '"') | Out-Null
  $deadline = (Get-Date).AddSeconds(20)
  while ((Get-Date) -lt $deadline) {
    if (Test-Path -LiteralPath $probeOut) { Start-Sleep -Milliseconds 400; $probeRan = $true; break }
    Start-Sleep -Milliseconds 300
  }
} catch {
  Add-Line ('Launch error  : ' + $_.Exception.Message)
}

if ($probeRan) {
  Add-Line 'PROBE OK - mshta executed the script.'
  $probeText = ''
  try { $probeText = [System.IO.File]::ReadAllText($probeOut, [System.Text.Encoding]::Unicode) } catch {
    try { $probeText = [System.IO.File]::ReadAllText($probeOut, [System.Text.Encoding]::UTF8) } catch { }
  }
  foreach ($l in ($probeText -split "`r?`n")) { if ($l.Trim()) { Add-Line ('  ' + $l.Trim()) } }
  if ($probeText -notmatch 'localStorage=OK') {
    Add-Line 'INFO: localStorage unavailable inside HTA - this is normal on IE11 for .hta. The app auto-falls back to %LOCALAPPDATA%\OfficeRewarder\rewarder.json. No action needed.'
  }
  if ($probeText -notmatch 'fso=OK') {
    Add-Fix 'Scripting.FileSystemObject is blocked: the app cannot persist settings to disk. Ask the user to allow ActiveX for mshta.exe.'
  }
  if ($probeText -notmatch 'shellApp=OK') {
    Add-Line 'INFO: Shell.Application blocked - the pin button will degrade to focus-keeping. The app still runs. No action needed.'
  }
} else {
  Add-Line 'PROBE FAILED - mshta did not produce any output.'
  Add-Block 'mshta cannot execute scripts on this machine (blocked by policy / antivirus / IE11 retirement). Use the browser build in web/index.html instead.'
}

# ------------------------------------------------- 4. payload encoding
Add-Line ''
Add-Line '=== 4. Payload encoding ==='
if (-not (Test-Path -LiteralPath $src)) {
  Add-Line 'PAYLOAD MISSING'
  Add-Block '上班奖励器.hta not found in repository root.'
} else {
  $bytes = [System.IO.File]::ReadAllBytes($src)
  $hasBom = ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF)
  Add-Line ('File          : ' + $src)
  Add-Line ('Size          : ' + $bytes.Length + ' bytes')
  Add-Line ('UTF-8 BOM     : ' + $(if ($hasBom) { 'YES' } else { 'NO' }))
  $firstLine = ''
  try { $firstLine = [System.IO.File]::ReadAllLines($src, [System.Text.Encoding]::UTF8)[0] } catch { }
  Add-Line ('First line    : ' + $firstLine)
  $text = [System.Text.Encoding]::UTF8.GetString($bytes)
  if ($text -match '<hta:application') { Add-Line 'hta:application : OK' } else { Add-Line 'hta:application : MISSING'; Add-Block 'Not a valid HTA file.' }
  if ($text -match 'charset=utf-8') { Add-Line 'charset meta     : OK' } else { Add-Line 'charset meta     : MISSING'; Add-Fix 'Add <meta http-equiv="Content-Type" content="text/html; charset=utf-8"> to keep Chinese readable.' }
  if ($text -match '\blet\s+\w|\bconst\s+\w|=>|`') { Add-Line 'ES5 check        : FAILED (modern syntax found)'; Add-Fix 'Modern JS syntax detected; IE11 (MSHTML) cannot parse it.' }
  else { Add-Line 'ES5 check        : OK (no let/const/arrow/template-literal)' }
  if (-not $hasBom) { Add-Fix 'File has no UTF-8 BOM. tools\setup.ps1 will add one automatically.' }
  $sha = (Get-FileHash -LiteralPath $src -Algorithm SHA256).Hash
  Add-Line ('SHA256        : ' + $sha)
}

# ------------------------------------------------- 5. optional self test
Add-Line ''
Add-Line '=== 5. Self test (optional, needs Node.js) ==='
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Add-Line 'node not found - skipping (not required to RUN the app).'
} elseif ($SkipSelfTest) {
  Add-Line 'skipped by -SkipSelfTest'
} else {
  $test = Join-Path $root 'tools\selftest.js'
  if (-not (Test-Path -LiteralPath $test)) { Add-Line 'tools\selftest.js missing'; Add-Block 'Self test file missing.' }
  else {
    $out = & $node.Source $test 2>&1 | Out-String
    Add-Line ($out.Trim())
    if ($LASTEXITCODE -eq 0) { Add-Line 'Self test       : PASS' }
    else { Add-Line 'Self test       : FAIL'; Add-Block 'Algorithm self test failed.' }
  }
}

# ------------------------------------------------------------- 6. summary
Add-Line ''
Add-Line '=== 6. Summary ==='
if ($blockers.Count -eq 0 -and $fixes.Count -eq 0) { $result = $READY }
elseif ($blockers.Count -eq 0) { $result = $NEEDS }
else { $result = $BLOCK }

if ($fixes.Count -gt 0) {
  Add-Line 'FIX: (non blocking, please note them in your final answer)'
  foreach ($f in $fixes) { Add-Line ('  - ' + $f) }
}
if ($blockers.Count -gt 0) {
  Add-Line 'BLOCK: (this machine cannot run the HTA build)'
  foreach ($b in $blockers) { Add-Line ('  - ' + $b) }
}

$header = @(
  $REPORT_TITLE,
  ('Generated : ' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss')),
  ('Result    : ' + $result),
  ''
)
$all = $header + $lines
[System.IO.File]::WriteAllText($reportPath, ($all -join "`r`n"), (New-Object System.Text.UTF8Encoding($false)))

Write-Host ''
Write-Host ('Report written : ' + $reportPath)
try { Remove-Item -LiteralPath $probeDir -Recurse -Force -ErrorAction SilentlyContinue } catch { }
Write-Host ('Result         : ' + $result)
if ($fixes.Count -gt 0) { Write-Host ('Non blocking   : ' + $fixes.Count + ' item(s), see report') }
if ($blockers.Count -gt 0) { Write-Host ('Blocking       : ' + $blockers.Count + ' item(s), see report') }
Write-Host ''
Write-Host ('RESULT: ' + $result)
if ($result -eq $BLOCK) { exit 2 }
if ($result -eq $NEEDS) { exit 1 }
exit 0
