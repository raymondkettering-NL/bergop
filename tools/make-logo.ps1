# Maakt uit icon.svg de iconen icon-180.png en icon-512.png, en logo-512.png met de hele naam Bergop.cc
# (voor de app-pagina bij intervals.icu). Zonder ronde hoeken: die maakt de telefoon zelf.
# Draaien na een wijziging van icon.svg.
param([string]$Root = (Split-Path -Parent $PSScriptRoot))
Add-Type -AssemblyName System.Drawing
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("bergop-logo-" + [guid]::NewGuid())
New-Item -ItemType Directory $tmp | Out-Null
$svg = (Get-Content (Join-Path $Root 'icon.svg') -Raw -Encoding UTF8) -replace ' rx="112"', ''
"<!doctype html><style>body{margin:0;overflow:hidden}svg{display:block;width:1024px;height:1024px}</style>$svg" | Out-File "$tmp\i.html" -Encoding utf8
# De naam: de B uit het icoon is de eerste letter, daarna ergop.cc in het lettertype van de site.
$path = [regex]::Match($svg, ' d="([^"]+)"').Groups[1].Value
$font = 'file:///' + ((Join-Path $Root 'assets\fonts\sofia-sans-extra-condensed-latin.woff2') -replace '\\', '/')
@"
<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: S; src: url("$font"); font-weight: 1 1000; }
body { margin: 0; overflow: hidden; width: 1024px; height: 1024px; background: #f3c31b; color: #1f2a2c; display: grid; place-items: center; }
p { margin: 0; font: 900 276px/1 S; letter-spacing: -.012em; white-space: nowrap; }
svg { height: .7em; width: auto; margin-right: .035em; vertical-align: baseline; fill: currentColor; }
</style><p><svg viewBox="0 0 79 120"><path fill-rule="evenodd" d="$path"/></svg>ergop.cc</p>
"@ | Out-File "$tmp\n.html" -Encoding utf8
foreach ($n in 'i', 'n') {
  Start-Process $edge -Wait -WindowStyle Hidden -ArgumentList '--headless', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', "--user-data-dir=`"$tmp\e$n`"", '--window-size=1024,1024', "--screenshot=`"$tmp\$n.png`"", "`"file:///$($tmp -replace '\\','/')/$n.html`""
}
foreach ($f in @(@('icon-180.png', 180, 'i'), @('icon-512.png', 512, 'i'), @('logo-512.png', 512, 'n'))) {
  $src = [Drawing.Image]::FromFile("$tmp\$($f[2]).png")
  $b = New-Object Drawing.Bitmap $f[1], $f[1]; $g = [Drawing.Graphics]::FromImage($b)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
  $g.DrawImage($src, 0, 0, $f[1], $f[1]); $g.Dispose()
  $b.Save((Join-Path $Root $f[0]), [Drawing.Imaging.ImageFormat]::Png); $b.Dispose(); $src.Dispose()
  "Gemaakt: $($f[0])"
}
