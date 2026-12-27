$ErrorActionPreference = 'Stop'

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$backendEnv = Join-Path $projectRoot 'backend\.env'
$port = 8001

if (-not (Test-Path -LiteralPath $backendEnv)) {
    throw "Missing $backendEnv. Create the Git-ignored backend/.env before starting the API."
}

$listeners = @(netstat -ano -p tcp | Select-String -Pattern "^\s*TCP\s+\S+:$port\s+\S+\s+LISTENING\s+\d+\s*$")
if ($listeners.Count -gt 0) {
    $processIds = ($listeners | ForEach-Object { ($_ -split '\s+')[-1] } | Select-Object -Unique) -join ', '
    throw "Port $port is already in use by process ID(s) $processIds. Stop that process before starting IELTS-Coach V2."
}

$python = (Get-Command python.exe -ErrorAction Stop).Source
$stdoutLog = Join-Path $env:TEMP 'ielts-coach-v2-backend.stdout.log'
$stderrLog = Join-Path $env:TEMP 'ielts-coach-v2-backend.stderr.log'
$arguments = @('-m', 'uvicorn', 'app.main:app', '--app-dir', 'backend', '--host', '127.0.0.1', '--port', "$port")

$process = Start-Process -FilePath $python -ArgumentList $arguments -WorkingDirectory $projectRoot -WindowStyle Hidden -RedirectStandardOutput $stdoutLog -RedirectStandardError $stderrLog -PassThru
Start-Sleep -Milliseconds 500
if ($process.HasExited) {
    throw "Backend exited during startup. See $stderrLog."
}

try {
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        Start-Sleep -Seconds 1
        try {
            $health = Invoke-RestMethod -Uri "http://127.0.0.1:$port/health" -TimeoutSec 2
            if ($health) {
                Write-Output "IELTS-Coach V2 backend is running on http://127.0.0.1:$port (PID $($process.Id))."
                exit 0
            }
        } catch {
            if ($process.HasExited) { break }
        }
    }
} finally {
    $process.Refresh()
}

if ($process.HasExited) {
    throw "Backend exited before /health became available. See $stderrLog."
}
throw "Backend did not become healthy within 30 seconds. See $stdoutLog and $stderrLog."
