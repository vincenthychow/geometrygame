$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$publicAssets = Join-Path $root 'public\assets'
$outDir = Join-Path $root 'standalone'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function Write-TexturePack {
  param(
    [string]$PackName,
    [System.IO.FileInfo[]]$Files
  )

  $sb = [System.Text.StringBuilder]::new()
  [void]$sb.Append("window.__STANDALONE_TEXTURES__=Object.assign(window.__STANDALONE_TEXTURES__||{},{")

  $first = $true
  foreach ($file in ($Files | Sort-Object FullName)) {
    $rel = $file.FullName.Substring($publicAssets.Length).Replace('\', '/')
    $key = "./assets$rel"
    $ext = $file.Extension.ToLowerInvariant()
    $mime = if ($ext -eq '.jpg' -or $ext -eq '.jpeg') { 'image/jpeg' } else { 'image/png' }
    $b64 = [Convert]::ToBase64String([System.IO.File]::ReadAllBytes($file.FullName))

    if (-not $first) {
      [void]$sb.Append(',')
    }
    $first = $false
    [void]$sb.Append('"')
    [void]$sb.Append($key)
    [void]$sb.Append('":"data:')
    [void]$sb.Append($mime)
    [void]$sb.Append(';base64,')
    [void]$sb.Append($b64)
    [void]$sb.Append('"')
  }

  [void]$sb.Append("});`n")
  $outPath = Join-Path $outDir "tex-$PackName.js"
  [System.IO.File]::WriteAllText($outPath, $sb.ToString(), [System.Text.UTF8Encoding]::new($false))
  $sizeKB = [Math]::Round((Get-Item $outPath).Length / 1KB, 1)
  Write-Host "Wrote tex-$PackName.js ($($Files.Count) files, $sizeKB KB)"
}

# 1. Figures pack
$figFiles = @(Get-ChildItem -File -Path (Join-Path $publicAssets 'figures') -Filter '*.png')
Write-TexturePack -PackName 'figures' -Files $figFiles

# 2. Per-world packs (backdrop + enemies + bosses)
$worldMap = @(
  @{ Num = 1; Id = 'angles' },
  @{ Num = 2; Id = 'triangles' },
  @{ Num = 3; Id = 'polygons' },
  @{ Num = 4; Id = 'solids' },
  @{ Num = 5; Id = 'finale' },
  @{ Num = 6; Id = 'polygon_names' }
)

foreach ($w in $worldMap) {
  $n = $w.Num
  $files = @()
  $files += Get-ChildItem -File -Path (Join-Path $publicAssets 'art') -Filter "bg_w${n}_*.jpg"
  $files += Get-ChildItem -File -Path (Join-Path $publicAssets 'enemies') -Filter "w${n}_*.png"
  $files += Get-ChildItem -File -Path (Join-Path $publicAssets 'bosses') -Filter "b${n}_*.png"
  Write-TexturePack -PackName $w.Id -Files $files
}
