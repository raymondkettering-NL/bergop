# Maakt het logo: de berg met daaronder "bergop.cc". Ook de beginschermiconen:
#   -Size 180 -Out icon-180.png   en   -Size 512 -Out icon-512.png
# Voor de app-pagina bij intervals.icu en andere plekken waar een vierkant logo nodig is.
param([string]$Root = (Split-Path -Parent $PSScriptRoot), [int]$Size = 512, [string]$Out = "logo-512.png")
Add-Type -AssemblyName System.Drawing

$bmp = New-Object System.Drawing.Bitmap $Size, $Size
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$g.TextRenderingHint = 'AntiAliasGridFit'
$k = $Size / 512.0
$g.Clear([System.Drawing.ColorTranslator]::FromHtml('#16191d'))

# Berg uit icon.svg, op 70% en hoger gezet zodat de naam eronder past.
$s = 0.70; $top = 84
function P([double[]]$xy) {
  $pts = @()
  for ($i = 0; $i -lt $xy.Length; $i += 2) {
    $x = 256 + ($xy[$i] - 256) * $s; $y = ($xy[$i + 1] - 150) * $s + $top
    $pts += New-Object System.Drawing.PointF ([float]($x * $k)), ([float]($y * $k))
  }
  return ,$pts
}
$brush = { param($hex) New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($hex)) }
$orange = & $brush '#f0a24a'; $snow = & $brush '#e8eaed'; $green = & $brush '#5fb36b'
$g.FillPolygon($orange, (P @(56,400, 196,196, 262,290, 330,150, 456,400)))
$g.FillPolygon($snow, (P @(330,150, 366,224, 338,212, 316,238, 298,214)))
$g.FillPolygon($snow, (P @(196,196, 222,234, 204,228, 190,244, 176,226)))
$bar = P @(56,400, 456,418)
$g.FillRectangle($green, $bar[0].X, $bar[0].Y, $bar[1].X - $bar[0].X, $bar[1].Y - $bar[0].Y)

# Naam: "bergop" licht, ".cc" in het oranje van de berg. Zo groot als past in 400 px.
$fam = @('Bahnschrift SemiBold SemiConden', 'Bahnschrift SemiBold', 'Bahnschrift', 'Segoe UI Semibold') |
  Where-Object { (New-Object System.Drawing.Font($_, 10)).Name -eq $_ } | Select-Object -First 1
if (-not $fam) { $fam = 'Segoe UI' }
$fmt = [System.Drawing.StringFormat]::GenericTypographic
$pt = 120
do {
  $font = New-Object System.Drawing.Font($fam, [float]($pt * $k), [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
  $w1 = $g.MeasureString('bergop', $font, 10000, $fmt).Width
  $w2 = $g.MeasureString('.cc', $font, 10000, $fmt).Width
  $pt -= 2
} while (($w1 + $w2) -gt 400 * $k)
$x = ($Size - ($w1 + $w2)) / 2
$y = 346 * $k
$g.DrawString('bergop', $font, $snow, [float]$x, [float]$y, $fmt)
$g.DrawString('.cc', $font, $orange, [float]($x + $w1), [float]$y, $fmt)

$out = Join-Path $Root $Out
$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
"Logo gemaakt: $out (lettertype $fam, $pt px)"
