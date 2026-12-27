$ErrorActionPreference = "Stop"
$dest = Join-Path $PSScriptRoot '../dist/AulaGlobal-Slides.zip'
$folder = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ("AulaSlides-" + [guid]::NewGuid().ToString('N')))
$exe = Join-Path $folder.FullName 'AulaGlobal-Slides.exe'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $compiler /nologo /codepage:65001 /target:winexe /optimize+ /r:Microsoft.CSharp.dll /r:System.dll /r:System.Core.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll "/out:$exe" (Join-Path $PSScriptRoot 'Program.cs') (Join-Path $PSScriptRoot 'Slides.cs')
if ($LASTEXITCODE -ne 0) {throw "Compilation failed"}
Compress-Archive -LiteralPath $exe -DestinationPath $dest -Force
Write-Output $exe
