$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$root = Split-Path (Split-Path (Get-Command code.cmd).Source)
$ts = Get-ChildItem $root -Recurse -Filter typescript.js | Where-Object FullName -like '*extensions\node_modules\typescript\lib\typescript.js' | Select-Object -First 1
if (!$ts) { throw 'Cannot locate VS Code TypeScript' }
$previous = $env:ELECTRON_RUN_AS_NODE
try {
  $env:ELECTRON_RUN_AS_NODE='1'
  & "$root\Code.exe" compile.cjs $ts.FullName | Out-Host
  if ($LASTEXITCODE) {throw 'Compilation failed'}
  & "$root\Code.exe" tests.cjs | Out-Host
  if ($LASTEXITCODE) {throw 'Tests failed'}
} finally { $env:ELECTRON_RUN_AS_NODE=$previous }
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression
$p = Get-Content package.json -Raw -Encoding UTF8 | ConvertFrom-Json
$v = $p.version
$file = Join-Path $PWD "quotarail-$v.vsix"
$zip = New-Object IO.Compression.ZipArchive([IO.File]::Create($file),[IO.Compression.ZipArchiveMode]::Create)
try {
  foreach ($name in 'package.json','LICENSE','README.md','README.en.md','dist/core.js','dist/extension.js',$p.icon) {
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Join-Path $PWD $name),"extension/$name") | Out-Null
  }
  function Write-ZipText($name,$value) {
    $writer = New-Object IO.StreamWriter($zip.CreateEntry($name).Open())
    try {$writer.Write($value)} finally {$writer.Dispose()}
  }
  Write-ZipText '[Content_Types].xml' '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="png" ContentType="image/png"/><Default Extension="json" ContentType="application/json"/><Default Extension="js" ContentType="application/javascript"/><Default Extension="md" ContentType="text/markdown"/><Default Extension="vsixmanifest" ContentType="text/xml"/><Override PartName="/extension/LICENSE" ContentType="text/plain"/></Types>'
  Write-ZipText 'extension.vsixmanifest' @"
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
<Metadata><Identity Language="en-US" Id="$($p.name)" Version="$v" Publisher="$($p.publisher)"/>
<DisplayName>QuotaRail</DisplayName><Description>$([Security.SecurityElement]::Escape($p.description))</Description>
<GalleryFlags>Public</GalleryFlags><Tags>$($p.keywords -join ',')</Tags><Categories>Other</Categories><License>extension/LICENSE</License><Icon>extension/$($p.icon)</Icon>
<Properties><Property Id="Microsoft.VisualStudio.Code.Engine" Value="$($p.engines.vscode)"/><Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="ui"/></Properties></Metadata>
<Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation><Dependencies/>
<Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/>
<Asset Type="Microsoft.VisualStudio.Services.Icons.Default" Path="extension/$($p.icon)" Addressable="true"/>
<Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true"/>
<Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE" Addressable="true"/></Assets></PackageManifest>
"@
} finally {$zip.Dispose()}
Write-Output $file
