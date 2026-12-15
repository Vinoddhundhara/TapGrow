#!/usr/bin/env pwsh
# QRFlow - Start both backend and frontend
Write-Host "Starting QRFlow Platform..." -ForegroundColor Cyan

# Start backend
$backend = Start-Process -FilePath "npm" -ArgumentList "run", "dev" -WorkingDirectory "$PSScriptRoot\backend" -PassThru -NoNewWindow

Write-Host "Backend starting on http://localhost:5000" -ForegroundColor Green

Start-Sleep -Seconds 2

# Start frontend
$frontend = Start-Process -FilePath "npm" -ArgumentList "run", "dev" -WorkingDirectory "$PSScriptRoot\frontend" -PassThru -NoNewWindow

Write-Host "Frontend starting on http://localhost:5173" -ForegroundColor Green
Write-Host ""
Write-Host "Dashboard: http://localhost:5173" -ForegroundColor Yellow
Write-Host "Login: admin@qrflow.com" -ForegroundColor Yellow
Write-Host ""
Write-Host "Press Ctrl+C to stop both servers" -ForegroundColor Gray

try {
    Wait-Process -Id $backend.Id
} finally {
    Stop-Process -Id $frontend.Id -ErrorAction SilentlyContinue
}
