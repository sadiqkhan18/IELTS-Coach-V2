$ErrorActionPreference = 'Stop'

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$frontendRoot = Join-Path $projectRoot 'frontend'
$port = 5174

if (-not (Test-Path -LiteralPath (Join-Path $frontendRoot 'package.json'))) {
    throw "Frontend package.json was not found at $frontendRoot."
}

$listeners = @(netstat -ano -p tcp | Select-String -Pattern "^\s*TCP\s+\S+:$port\s+\S+\s+LISTENING\s+\d+\s*$")
if ($listeners.Count -gt 0) {
    $processIds = ($listeners | ForEach-Object { ($_ -split '\s+')[-1] } | Select-Object -Unique) -join ', '
    throw "Port $port is already in use by process ID(s) $processIds. Stop that process before starting IELTS-Coach V2."
}

$npm = (Get-Command npm.cmd -ErrorAction Stop).Source
$stdoutLog = Join-Path $env:TEMP 'ielts-coach-v2-frontend.stdout.log'
$stderrLog = Join-Path $env:TEMP 'ielts-coach-v2-frontend.stderr.log'
$arguments = @('run', 'dev', '--', '--configLoader', 'native', '--host', '127.0.0.1', '--port', "$port")

$process = Start-Process -FilePath $npm -ArgumentList $arguments -WorkingDirectory $frontendRoot -WindowStyle Hidden -RedirectStandardOutput $stdoutLog -RedirectStandardError $stderrLog -PassThru
Start-Sleep -Milliseconds 500
if ($process.HasExited) {
    throw "Frontend exited during startup. See $stderrLog."
}

try {
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        Start-Sleep -Seconds 1
        try {
            $response = Invoke-WebRequest -Uri "http://127.0.0.1:$port/" -TimeoutSec 2 -UseBasicParsing
            if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500) {
                Write-Output "IELTS-Coach V2 frontend is running on http://127.0.0.1:$port (PID $($process.Id))."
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
    throw "Frontend exited before Vite became available. See $stderrLog."
}
throw "Frontend did not become available within 30 seconds. See $stdoutLog and $stderrLog."
