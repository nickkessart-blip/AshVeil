param(
  [string]$Root = (Join-Path $PSScriptRoot "..\\game")
)
$ErrorActionPreference = "Stop"
$Root = [IO.Path]::GetFullPath($Root)
$RootPrefix = $Root.TrimEnd([IO.Path]::DirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
$mime = @{
  ".html"="text/html; charset=utf-8"; ".js"="text/javascript; charset=utf-8";
  ".css"="text/css; charset=utf-8"; ".json"="application/json; charset=utf-8";
  ".png"="image/png"; ".jpg"="image/jpeg"; ".jpeg"="image/jpeg"; ".svg"="image/svg+xml";
  ".webp"="image/webp"; ".ico"="image/x-icon"; ".wav"="audio/wav"; ".mp3"="audio/mpeg";
  ".ogg"="audio/ogg"; ".glb"="model/gltf-binary"; ".gltf"="model/gltf+json"; ".woff2"="font/woff2"
}
$listener = $null
$port = 5173
foreach ($candidate in 5173..5193) {
  try {
    $l = [System.Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $candidate)
    $l.Start()
    $listener = $l; $port = $candidate; break
  } catch { try { if($l){$l.Stop()} } catch {} }
}
if (-not $listener) { Write-Host "[Ash Veil] Не удалось открыть локальный порт." -ForegroundColor Red; Read-Host "Enter"; exit 1 }
$url = "http://127.0.0.1:$port/"
Write-Host ""
Write-Host "ASH VEIL v3.5.0 PORTABLE" -ForegroundColor Cyan
Write-Host "Игра: $url"
Write-Host "Это окно является локальным сервером игры." -ForegroundColor DarkGray
Write-Host "Закрой окно, чтобы остановить игру." -ForegroundColor DarkGray
Write-Host ""
Start-Process $url

function Send-Response($stream, [int]$code, [string]$status, [byte[]]$body, [string]$contentType, [long]$length = -1) {
  if($length -lt 0){$length=$body.Length}
  $head = "HTTP/1.1 $code $status`r`nContent-Type: $contentType`r`nContent-Length: $length`r`nCache-Control: no-store`r`nConnection: close`r`n`r`n"
  $hb = [Text.Encoding]::ASCII.GetBytes($head)
  $stream.Write($hb,0,$hb.Length)
  if($body.Length -gt 0){$stream.Write($body,0,$body.Length)}
}

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $client.ReceiveTimeout = 3000
      $client.SendTimeout = 15000
      $stream = $client.GetStream()
      $reader = New-Object IO.StreamReader($stream, [Text.Encoding]::ASCII, $false, 4096, $true)
      $requestLine = $reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($requestLine)) { $client.Close(); continue }
      while (($line = $reader.ReadLine()) -ne $null -and $line -ne "") {}
      $parts = $requestLine.Split(' ')
      if ($parts.Count -lt 2) { $client.Close(); continue }
      $method = $parts[0]
      if($method -ne "GET" -and $method -ne "HEAD") {$b=[Text.Encoding]::UTF8.GetBytes("405");Send-Response $stream 405 "Method Not Allowed" $b "text/plain";continue}
      $requestPath = $parts[1].Split('?')[0]
      try { $requestPath = [Uri]::UnescapeDataString($requestPath) } catch {}
      if ($requestPath -eq "/") { $requestPath = "/index.html" }
      $rel = $requestPath.TrimStart('/').Replace('/', [IO.Path]::DirectorySeparatorChar)
      $full = [IO.Path]::GetFullPath((Join-Path $Root $rel))
      if (-not $full.StartsWith($RootPrefix, [StringComparison]::OrdinalIgnoreCase)) {
        $b=[Text.Encoding]::UTF8.GetBytes("403"); Send-Response $stream 403 "Forbidden" $b "text/plain; charset=utf-8"
      } elseif (Test-Path $full -PathType Container) {
        $full = Join-Path $full "index.html"
        if(Test-Path $full){$b=[IO.File]::ReadAllBytes($full); Send-Response $stream 200 "OK" $b "text/html; charset=utf-8"} else {$b=[Text.Encoding]::UTF8.GetBytes("404");Send-Response $stream 404 "Not Found" $b "text/plain"}
      } elseif (Test-Path $full -PathType Leaf) {
        $ext=[IO.Path]::GetExtension($full).ToLowerInvariant(); $ct=$mime[$ext]; if(-not $ct){$ct="application/octet-stream"}
        if($method -eq "HEAD") {$b=[byte[]]@()} else {$b=[IO.File]::ReadAllBytes($full)}
        Send-Response $stream 200 "OK" $b $ct ([IO.FileInfo]::new($full).Length)
      } else {
        $b=[Text.Encoding]::UTF8.GetBytes("404 Not Found"); Send-Response $stream 404 "Not Found" $b "text/plain; charset=utf-8"
      }
    } catch {
      try { $b=[Text.Encoding]::UTF8.GetBytes("500 Server Error"); Send-Response $stream 500 "Internal Server Error" $b "text/plain" } catch {}
    } finally { try{$client.Close()}catch{} }
  }
} finally { try{$listener.Stop()}catch{} }
