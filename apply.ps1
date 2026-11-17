#requires -Version 5.1
$ErrorActionPreference = 'Stop'

function Fail($msg) {
    Write-Host "[apply] ERROR: $msg" -ForegroundColor Red
    exit 1
}

$baseDir = $PSScriptRoot
if (-not $baseDir) { $baseDir = Split-Path -Parent $MyInvocation.MyCommand.Path }
if (-not $baseDir) { Fail "Cannot determine script directory." }

if ($args.Count -lt 1 -or [string]::IsNullOrWhiteSpace($args[0])) { Fail "Usage: apply.bat <patch-file>" }

$patchArg = [string]$args[0]
$patchPath = $patchArg
if (-not [System.IO.Path]::IsPathRooted($patchPath)) {
    $c1 = Join-Path $baseDir $patchPath
    if (Test-Path -LiteralPath $c1) { $patchPath = $c1 }
    else {
        $c2 = Join-Path (Get-Location).Path $patchPath
        if (Test-Path -LiteralPath $c2) { $patchPath = $c2 }
    }
}
if (-not (Test-Path -LiteralPath $patchPath)) { Fail "Patch file not found: $patchArg" }

Write-Host "[apply] Base:  $baseDir" -ForegroundColor Cyan
Write-Host "[apply] Patch: $patchPath" -ForegroundColor Cyan

$bytes = [System.IO.File]::ReadAllBytes($patchPath)
$offset = 0
if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) { $offset = 3 }
$text = [System.Text.Encoding]::UTF8.GetString($bytes, $offset, $bytes.Length - $offset)
$text = $text -replace "`r`n", "`n" -replace "`r", "`n"
$lines = $text -split "`n"

$files = New-Object System.Collections.Generic.List[object]
$curPath = $null
$curBody = $null

foreach ($line in $lines) {
    $trim = $line.Trim()

    if ($trim.StartsWith('```')) { continue }

    if ($line -match '^===FILE===\s*(.+?)\s*$') {
        if ($curPath -ne $null) { Fail "Nested ===FILE=== before ===END=== (open: $curPath)." }
        $p = $Matches[1].Trim()
        if ($p.Length -ge 2 -and (($p[0] -eq '"' -and $p[-1] -eq '"') -or ($p[0] -eq "'" -and $p[-1] -eq "'"))) {
            $p = $p.Substring(1, $p.Length - 2)
        }
        $curPath = $p
        $curBody = New-Object System.Collections.Generic.List[string]
        continue
    }

    if ($line -match '^===END===\s*$') {
        if ($curPath -eq $null) {
            Write-Host "[apply] WARN: ===END=== without ===FILE===, skipped." -ForegroundColor Yellow
            continue
        }
        $files.Add([pscustomobject]@{ Path = $curPath; Body = ($curBody -join "`r`n") })
        $curPath = $null
        $curBody = $null
        continue
    }

    if ($curPath -ne $null) { [void]$curBody.Add($line) }
}

if ($curPath -ne $null) { Fail "Block for '$curPath' is not closed with ===END===. Nothing written." }
if ($files.Count -eq 0) {
    Write-Host "[apply] WARN: No ===FILE=== ... ===END=== blocks found. Nothing to do." -ForegroundColor Yellow
    exit 0
}

$baseFull = [System.IO.Path]::GetFullPath($baseDir).TrimEnd('\','/')
$sep = [System.IO.Path]::DirectorySeparatorChar
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$written = 0

foreach ($f in $files) {
    $rel = ($f.Path -replace '\\','/')
    if ([System.IO.Path]::IsPathRooted($rel)) { Fail "Absolute path not allowed: $($f.Path)" }
    $targetFull = [System.IO.Path]::GetFullPath((Join-Path $baseFull $rel))
    if (-not ($targetFull -eq $baseFull -or $targetFull.StartsWith($baseFull + $sep, [System.StringComparison]::OrdinalIgnoreCase))) {
        Fail "Path escapes repository: $($f.Path)"
    }
    $dir = Split-Path -Parent $targetFull
    if ($dir -and -not (Test-Path -LiteralPath $dir)) {
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
    }
    $body = [string]$f.Body
    if ($body.Length -eq 0 -or -not $body.EndsWith("`n")) { $body = $body + "`r`n" }
    [System.IO.File]::WriteAllText($targetFull, $body, $utf8NoBom)
    $relShow = $targetFull.Substring($baseFull.Length).TrimStart('\','/')
    Write-Host ("[apply]   + " + $relShow) -ForegroundColor Green
    $written++
}

Write-Host ""
Write-Host "[apply] Done. Files written: $written" -ForegroundColor Green
exit 0