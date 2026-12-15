#requires -Version 5.1
<#
  One-click release helper for dsh-qingzhou v1.2.0.

  Usage (run from anywhere, PowerShell 5.1+ / 7+):
    pwsh -File scripts/release-1.2.0.ps1            # full release
    pwsh -File scripts/release-1.2.0.ps1 -DryRun    # checks only, no side effects
    pwsh -File scripts/release-1.2.0.ps1 -SkipPublish -SkipPush -SkipRelease

  Prerequisites:
    - npm login (npm whoami must succeed) and publish rights for dsh-qingzhou
    - git credentials for https://github.com/TsubasaKotori/dsh-qingzhou
    - optional: GitHub CLI (gh) authenticated, for the Release asset
#>
[CmdletBinding()]
param(
  [switch]$DryRun,
  [switch]$SkipTests,
  [switch]$SkipPublish,
  [switch]$SkipPush,
  [switch]$SkipRelease
)

$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
Set-Location $repo

$version = "1.2.0"
$tag = "v$version"
$zipName = "dsh-qingzhou-$version-dsh0.3.0-adapted.zip"
$reviewDir = Join-Path $repo "release"
$zipPath = Join-Path $reviewDir $zipName
$notesPath = Join-Path $reviewDir "release-notes-v1.2.0.md"

function Step($n, $text) { Write-Host ""; Write-Host "[$n/7] $text" -ForegroundColor Cyan }

Step 1 "Preflight: repo, version, clean tree, release assets"
$pkg = Get-Content (Join-Path $repo "package.json") -Raw | ConvertFrom-Json
if ($pkg.version -ne $version) { throw "package.json version is $($pkg.version), expected $version" }
if (-not (Test-Path $zipPath)) { throw "release zip not found: $zipPath" }
if (-not (Test-Path $notesPath)) { throw "release notes not found: $notesPath" }
$status = @(git status --porcelain)
if ($status.Count -gt 0) {
  $status | ForEach-Object { Write-Host "  $_" }
  throw "git working tree is not clean; commit/stash before releasing."
}
Write-Host "  repo=$repo version=$version zip=$zipName"

Step 2 "Local checks: node --check"
Get-ChildItem (Join-Path $repo "lib") -Filter *.js | ForEach-Object {
  node --check $_.FullName
  if ($LASTEXITCODE -ne 0) { throw "node --check failed: $($_.Name)" }
}
Write-Host "  lib syntax OK"

Step 3 "Tests: npm test"
if ($SkipTests) {
  Write-Host "  skipped (-SkipTests)" -ForegroundColor Yellow
} else {
  npm test
  if ($LASTEXITCODE -ne 0) { throw "npm test failed" }
}

Step 4 "npm registry: auth + unpublished version"
$who = npm whoami 2>&1
if ($LASTEXITCODE -ne 0) { throw "npm is not logged in. Run 'npm login' first. ($who)" }
Write-Host "  npm user: $who"
$existing = npm view "dsh-qingzhou@$version" version 2>$null
if ($LASTEXITCODE -eq 0 -and $existing -match $version) {
  throw "dsh-qingzhou@$version is already published; bump the version instead of republishing."
}
Write-Host "  dsh-qingzhou@$version is not on npm yet"

Step 5 "npm publish"
if ($DryRun -or $SkipPublish) {
  $mode = if ($DryRun) { "DryRun" } else { "SkipPublish" }
  Write-Host "  skipped ($mode). Would run: npm publish" -ForegroundColor Yellow
} else {
  npm publish
  if ($LASTEXITCODE -ne 0) { throw "npm publish failed" }
}

Step 6 "git push: main + tag"
if ($DryRun -or $SkipPush) {
  $mode = if ($DryRun) { "DryRun" } else { "SkipPush" }
  Write-Host "  skipped ($mode). Would run:" -ForegroundColor Yellow
  Write-Host "    git push origin main"
  Write-Host "    git push origin $tag"
} else {
  git push origin main
  if ($LASTEXITCODE -ne 0) { throw "git push main failed" }
  git push origin $tag
  if ($LASTEXITCODE -ne 0) { throw "git push $tag failed" }
}

Step 7 "GitHub Release + verification"
if ($DryRun -or $SkipRelease) {
  Write-Host "  skipped. Would run:" -ForegroundColor Yellow
  Write-Host "    gh release create $tag `"$zipPath`" --title `"轻舟 $tag - 选择性侵入优化落地 + 数据健康与兼容兜底`" --notes-file `"$notesPath`" -R TsubasaKotori/dsh-qingzhou"
  Write-Host "  Manual fallback: https://github.com/TsubasaKotori/dsh-qingzhou/releases/new?tag=$tag"
} else {
  $gh = Get-Command gh -ErrorAction SilentlyContinue
  if ($gh) {
    gh release create $tag $zipPath --title "轻舟 $tag — 选择性侵入优化落地 + 数据健康与兼容兜底" --notes-file $notesPath -R TsubasaKotori/dsh-qingzhou
    if ($LASTEXITCODE -ne 0) { throw "gh release create failed" }
  } else {
    Write-Host "  gh CLI not found. Create the Release manually and upload the zip:" -ForegroundColor Yellow
    Write-Host "    https://github.com/TsubasaKotori/dsh-qingzhou/releases/new?tag=$tag"
    Write-Host "    asset: $zipPath"
    Write-Host "    body : $notesPath"
  }
  Write-Host "  verifying npm + remote tag ..."
  npm view dsh-qingzhou version
  git ls-remote --tags origin $tag
}

Write-Host ""
if ($DryRun) {
  Write-Host "DryRun complete. No publish/push/release was performed." -ForegroundColor Green
} else {
  Write-Host "Release $version complete. Remember M5 requires reinstalling the plugin and restarting DSH." -ForegroundColor Green
}
