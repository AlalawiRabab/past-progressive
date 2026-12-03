# Functional Status Matrix — English Detective Agency

Generated: 2026-12-03

## Latest headed functional E2E

**Passed=25 Failed=0 Total=25** (session `UPCHJV`)

| # | Function | Result |
|---|----------|--------|
| 1 | Teacher login (storageState) | **Passed** |
| 2/3 | Student join + team distribution | **Passed** |
| 3a | Create session | **Passed** |
| 3b | Whiteboard auto-ensure | **Passed** |
| 4 | Command Center Next / stages | **Passed** |
| 5/6 | Concurrent whiteboard + teacher view | **Passed** |
| 7 | Live Mission Mirror + board counts | **Passed** |
| 8 | Teacher evaluation sidebar | **Passed** |
| 9 | Observer QR/link | **Passed** |
| 10 | Mission bell | **Passed** |
| 11 | Help signals | **Passed** |
| 12 | Synced timers | **Passed** |
| 13 | Leaderboard / points | **Passed** |
| 14 | Clues / mystery presentation | **Passed** |
| 15 | Pre + self assessments | **Passed** |
| 16 | Learning impact | **Passed** |
| 17 | Awards + reports | **Passed** |
| 18 | Presentation sync | **Passed** |
| 19 | RLS score hack blocked | **Passed** |
| 20 | Reload recovery | **Passed** |

## Fixed this cycle

- Login FormData / Playwright desync
- White screen: Realtime channel reuse after `subscribe()`
- Mirror + leaderboard E2E waits
