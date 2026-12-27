# Authentication verification

Live checks ran against `http://127.0.0.1:8001` using generated `example.invalid` test accounts. Passwords and bearer tokens stayed in process memory.

| Check | Result |
| --- | --- |
| Registration | Passed |
| Duplicate/old account preservation | Source records restored; no old records overwritten |
| Wrong password | Passed; HTTP 401 |
| Login | Passed; bearer token returned |
| Protected profile | Passed |
| Protected dashboard | Passed |
| Profile update persistence | Passed after refetch |
| Frontend protected routing | Passed in authenticated browser |
| Logout | Existing token-clear flow preserved |

The backend uses the existing password hashing and JWT services. No authentication bypass or hardcoded account was added.
