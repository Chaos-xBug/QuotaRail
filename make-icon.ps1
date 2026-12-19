$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force assets,.build | Out-Null
$bitmap=[Drawing.Bitmap]::new(1024,1024)
$g=[Drawing.Graphics]::FromImage($bitmap)
$g.SmoothingMode='AntiAlias'
$g.ScaleTransform(4,4)
function Make-Gradient($a,$b){
 [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Point]::new(214,0),[Drawing.Point]::new(42,256),[Drawing.ColorTranslator]::FromHtml($a),[Drawing.ColorTranslator]::FromHtml($b))
}
$bg=[Drawing.Drawing2D.GraphicsPath]::new()
$bg.AddArc(2,2,104,104,180,90)
$bg.AddArc(150,2,104,104,270,90)
$bg.AddArc(150,150,104,104,0,90)
$bg.AddArc(2,150,104,104,90,90)
$bg.CloseFigure()
$g.FillPath((Make-Gradient '#182E53' '#080F23'),$bg)
$diamond=[Drawing.Drawing2D.GraphicsPath]::new()
$diamond.AddBezier(128,19,148,67,189,108,237,128)
$diamond.AddBezier(237,128,189,148,148,189,128,237)
$diamond.AddBezier(128,237,108,189,67,148,19,128)
$diamond.AddBezier(19,128,67,108,108,67,128,19)
$diamond.CloseFigure()
$ink=[Drawing.ColorTranslator]::FromHtml('#112637')
$accent=Make-Gradient '#FFDC39' '#14BCD7'
$accent.InterpolationColors = $( $blend=[Drawing.Drawing2D.ColorBlend]::new(3); $blend.Colors=[Drawing.Color[]]@([Drawing.ColorTranslator]::FromHtml("#FFD52B"),[Drawing.ColorTranslator]::FromHtml("#B2E5A1"),[Drawing.ColorTranslator]::FromHtml("#00BBE2")); $blend.Positions=[single[]]@(0,0.46,1); $blend )
$g.FillPath($accent,$diamond)
$ring=[Drawing.Pen]::new($ink,16)
$ring.StartCap='Round'
$ring.EndCap='Round'
$g.DrawEllipse($ring,80,79,92,92)
$g.DrawLine($ring,145,144,163,162)
$rail=[Drawing.Pen]::new($ink,10)
$rail.StartCap='Round'
$rail.EndCap='Round'
$g.DrawLine($rail,108,115,144,115)
$g.DrawLine($rail,108,134,128,134)
$g.Dispose()
foreach($size in 256,48,24){
 $out=[Drawing.Bitmap]::new($size,$size)
 $canvas=[Drawing.Graphics]::FromImage($out)
 $canvas.InterpolationMode='HighQualityBicubic'
 $canvas.PixelOffsetMode='HighQuality'
 $canvas.DrawImage($bitmap,0,0,$size,$size)
 $canvas.Dispose()
 $dest=if($size -eq 256){'assets/icon.png'}else{".build/preview-$size.png"}
 $out.Save((Join-Path $PWD $dest),[Drawing.Imaging.ImageFormat]::Png)
 $out.Dispose()
}
$bitmap.Dispose()
