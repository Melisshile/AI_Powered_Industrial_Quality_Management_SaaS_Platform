# ControlNest full deploy for GCP / Database project voice-pen-19c5c
#
# HOW TO RUN THIS SCRIPT
#
# Command Prompt (cmd.exe): .\deploy.ps1 does NOT run the script — use either:
#   deploy.cmd
#   powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%CD%\deploy.ps1"
#
# PowerShell: from this repo root run:
#   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy.ps1
# Or if execution policy blocks scripts:
#   Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force; .\deploy.ps1
#
# Double-clicking deploy.ps1 usually opens it in an editor; double-click deploy.cmd instead.
#
# Prerequisites: gcloud CLI + firebase-tools, logged in; Blaze plan recommended for Cloud Run + Hosting.
# Set server secrets after first API deploy: Cloud Console -> Cloud Run -> controlnest-api -> Edit & deploy new revision
#   (GEMINI_API_KEY, FIREBASE_SERVICE_ACCOUNT JSON string, FIREBASE_STORAGE_BUCKET=voice-pen-19c5c.appspot.com)

$ErrorActionPreference = "Stop"
$PROJECT = "voice-pen-19c5c"
$REGION = "us-central1"
$SERVICE = "controlnest-api"
$Root = $PSScriptRoot
Set-Location $Root

# Fresh installs often lack gcloud on PATH until the shell restarts; add default install locations.
if (-not (Get-Command gcloud -ErrorAction SilentlyContinue)) {
  $gcloudBins = @(
    Join-Path ${env:ProgramFiles(x86)} "Google\Cloud SDK\google-cloud-sdk\bin"
    Join-Path $env:ProgramFiles "Google\Cloud SDK\google-cloud-sdk\bin"
  )
  foreach ($dir in $gcloudBins) {
    if (Test-Path (Join-Path $dir "gcloud.cmd")) {
      $env:Path = "$dir;$env:Path"
      break
    }
  }
}

$hasGcloud = [bool](Get-Command gcloud -ErrorAction SilentlyContinue)
if ($hasGcloud) {
  Write-Host "`n[1/3] Deploying API to Cloud Run..." -ForegroundColor Cyan
  gcloud run deploy $SERVICE `
    --source ./server `
    --region $REGION `
    --project $PROJECT `
    --allow-unauthenticated `
    --quiet

  $API_URL = gcloud run services describe $SERVICE --region $REGION --project $PROJECT --format="value(status.url)"
  if (-not $API_URL) { throw "Could not read Cloud Run URL" }
  Write-Host "API URL: $API_URL" -ForegroundColor Green

  Write-Host "`n[2/3] Building client (VITE_API_BASE_URL set for this build)..." -ForegroundColor Cyan
  $env:VITE_API_BASE_URL = $API_URL.TrimEnd("/")
} else {
  Write-Host "`n[1/3] SKIPPED: gcloud CLI not found (install Google Cloud SDK to deploy controlnest-api to Cloud Run)." -ForegroundColor Yellow
  Write-Host "        https://cloud.google.com/sdk/docs/install" -ForegroundColor DarkGray
  Remove-Item Env:\VITE_API_BASE_URL -ErrorAction SilentlyContinue
  Write-Host "`n[2/3] Building client (using client/.env for VITE_API_BASE_URL if set)..." -ForegroundColor Cyan
}
npm run build --prefix client

Write-Host "`n[3/3] Web hosting + Database rules + file storage..." -ForegroundColor Cyan
npx --yes firebase-tools@latest deploy --only "hosting,firestore,storage" --project $PROJECT

Write-Host "`nDone. Open: https://${PROJECT}.web.app" -ForegroundColor Green
Write-Host "Set Cloud Run env vars for AI + Database Admin SDK if you have not already." -ForegroundColor Yellow
Write-Host ""
Write-Host "Optional same-origin /api: after controlnest-api exists, add this rewrite BEFORE the SPA rule in firebase.json:" -ForegroundColor Yellow
Write-Host '  { "source": "/api/**", "run": { "serviceId": "controlnest-api", "region": "us-central1" } },' -ForegroundColor DarkGray
Write-Host "Then rebuild without VITE_API_BASE_URL and redeploy hosting (see top-of-file HOW TO RUN)." -ForegroundColor Yellow
