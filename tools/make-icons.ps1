# Maakt icon-180.png (iPhone-beginscherm) en icon-512.png, dezelfde tekening als icon.svg.
param([string]$Root = (Split-Path -Parent $PSScriptRoot))
Add-Type -AssemblyName System.Drawing

function New-Icon([int]$size, [string]$path) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $k = $size / 512.0
  $g.Clear([System.Drawing.ColorTranslator]::FromHtml('#16191d'))
  function P([double[]]$xy) {
    $pts = @(); for ($i = 0; $i -lt $xy.Length; $i += 2) { $pts += New-Object System.Drawing.PointF ([float]($xy[$i] * $k)), ([float]($xy[$i + 1] * $k)) }
    return ,$pts
  }
  $orange = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#f0a24a'))
  $snow = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#e8eaed'))
  $green = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#5fb36b'))
  $g.FillPolygon($orange, (P @(56,400, 196,196, 262,290, 330,150, 456,400)))
  $g.FillPolygon($snow, (P @(330,150, 366,224, 338,212, 316,238, 298,214)))
  $g.FillPolygon($snow, (P @(196,196, 222,234, 204,228, 190,244, 176,226)))
  $g.FillRectangle($green, [float](56 * $k), [float](400 * $k), [float](400 * $k), [float](18 * $k))
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}

New-Icon 180 (Join-Path $Root 'icon-180.png')
New-Icon 512 (Join-Path $Root 'icon-512.png')
"Iconen gemaakt in $Root"
