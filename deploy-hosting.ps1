# Firebase Hosting + rules only (no Cloud Run). Build client first.
# Set VITE_API_BASE_URL in client/.env to your API origin before building, or voice/Gemini/Excel features will fail.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
npm run build --prefix client
npx --yes firebase-tools@latest deploy --only "hosting,firestore,storage" --project voice-pen-19c5c
Write-Host "Hosting: https://voice-pen-19c5c.web.app" -ForegroundColor Green
