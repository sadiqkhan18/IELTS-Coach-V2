# Local V2 startup

The backend uses the Git-ignored file `backend/.env`. It points to the existing `ielts_coach_v2` PostgreSQL database and contains the local authentication secret; do not commit, print, or share that file.

Start the services independently from PowerShell:

```powershell
Set-Location D:\IELTS-COACH-V2
& .\scripts\start_backend.ps1
```

```powershell
Set-Location D:\IELTS-COACH-V2
& .\scripts\start_frontend.ps1
```

The backend listens on `http://127.0.0.1:8001` and the Vite frontend listens on `http://127.0.0.1:5174`. Each script uses its own project directory, waits for the service to respond, and refuses to create a duplicate listener when its port is already occupied. Logs from the hidden processes are written to the Windows temporary directory.

To restart only one service, stop the listener on its port and run its script again:

```powershell
$connection = netstat -ano -p tcp | Select-String ':8001\s+.*LISTENING\s+\d+$' | Select-Object -First 1
if ($connection) { Stop-Process -Id (($connection.ToString() -split '\s+')[-1]) -Force }
Set-Location D:\IELTS-COACH-V2
& .\scripts\start_backend.ps1
```

```powershell
$connection = netstat -ano -p tcp | Select-String ':5174\s+.*LISTENING\s+\d+$' | Select-Object -First 1
if ($connection) { Stop-Process -Id (($connection.ToString() -split '\s+')[-1]) -Force }
Set-Location D:\IELTS-COACH-V2
& .\scripts\start_frontend.ps1
```

Verification endpoints:

- Backend health: `http://127.0.0.1:8001/health`
- PostgreSQL readiness: `http://127.0.0.1:8001/ready`
- Frontend: `http://127.0.0.1:5174/`

The current Windows Vite startup was verified with `frontend/node_modules/.vite-temp` present and no cache-permission error. If a future `spawn EPERM` occurs, distinguish the browser-process permission from Vite: Playwright bundled Chromium may require an approved elevated test run, while the Vite server should be checked independently.

Current optional speech status: FFmpeg is available; Groq is configured; no local Whisper model path, MFA executable/assets, Piper voice, or compatible Wav2Vec2 extraction stack is configured. The application keeps the corresponding evidence gates and does not fabricate speech results.
