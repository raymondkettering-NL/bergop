# Maakt de iconen uit icon.svg: icon-180.png, icon-512.png en logo-512.png (voor de app-pagina bij
# intervals.icu). Zonder ronde hoeken: die maakt de telefoon zelf. Draaien na een wijziging van icon.svg.
param([string]$Root = (Split-Path -Parent $PSScriptRoot))
Add-Type -AssemblyName System.Drawing
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("bergop-logo-" + [guid]::NewGuid())
New-Item -ItemType Directory $tmp | Out-Null
$svg = (Get-Content (Join-Path $Root 'icon.svg') -Raw -Encoding UTF8) -replace ' rx="112"', ''
"<!doctype html><style>body{margin:0;overflow:hidden}svg{display:block;width:1024px;height:1024px}</style>$svg" | Out-File "$tmp\i.html" -Encoding utf8
Start-Process $edge -Wait -WindowStyle Hidden -ArgumentList '--headless', '--disable-gpu', '--hide-scrollbars', "--user-data-dir=`"$tmp\e`"", '--window-size=1024,1024', "--screenshot=`"$tmp\i.png`"", "`"file:///$($tmp -replace '\\','/')/i.html`""
$src = [Drawing.Image]::FromFile("$tmp\i.png")
foreach ($f in @(@('icon-180.png', 180), @('icon-512.png', 512), @('logo-512.png', 512))) {
  $b = New-Object Drawing.Bitmap $f[1], $f[1]; $g = [Drawing.Graphics]::FromImage($b)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
  $g.DrawImage($src, 0, 0, $f[1], $f[1]); $g.Dispose()
  $b.Save((Join-Path $Root $f[0]), [Drawing.Imaging.ImageFormat]::Png); $b.Dispose()
  "Gemaakt: $($f[0])"
}
$src.Dispose()
