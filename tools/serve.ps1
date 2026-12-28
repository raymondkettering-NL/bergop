# Eenvoudige lokale webserver om de app te testen: http://localhost:8765/
# Met -Banen 6 luistert hij ook op 8865 tot en met 8870: elke baan van test/snel.html heeft een eigen adres nodig.
param([int]$Port = 8765, [string]$Root = (Split-Path -Parent $PSScriptRoot), [int]$Banen = 0)
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8';
  '.svg'='image/svg+xml'; '.png'='image/png'; '.json'='application/json'; '.webmanifest'='application/manifest+json'; '.md'='text/plain; charset=utf-8' }
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
for ($i = 0; $i -lt $Banen; $i++) { $listener.Prefixes.Add("http://localhost:$($Port + 100 + $i)/") }
$listener.Start()
Write-Host "Server draait op http://localhost:$Port/ (map $Root)"
$rootFull = [System.IO.Path]::GetFullPath($Root)
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  try {
    $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
    if ($rel -eq '' -or $rel.EndsWith('/')) { $rel = $rel + 'index.html' }
    $file = [System.IO.Path]::GetFullPath((Join-Path $rootFull $rel))
    if (-not $file.StartsWith($rootFull) -or -not (Test-Path $file -PathType Leaf)) {
      $ctx.Response.StatusCode = 404
    } else {
      $bytes = [System.IO.File]::ReadAllBytes($file)
      $ext = [System.IO.Path]::GetExtension($file).ToLower()
      $ctx.Response.ContentType = $(if ($types[$ext]) { $types[$ext] } else { 'application/octet-stream' })
      $ctx.Response.Headers.Add('Cache-Control', 'no-store')
      if ($Banen) { $ctx.Response.Headers.Add('Origin-Agent-Cluster', '?1') } # elke baan een eigen proces
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    }
  } catch { $ctx.Response.StatusCode = 500 }
  $ctx.Response.Close()
}
