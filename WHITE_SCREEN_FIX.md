# White Screen After Login — Root Cause & Fix

## Root cause

Uncaught Realtime client error crashed the React tree:

`cannot add postgres_changes callbacks for realtime:timers:<sessionId> after subscribe()`

### Why

1. Hooks used **fixed channel names** (`timers:${sessionId}`, `mirror:${sessionId}`, …).
2. React **StrictMode** (and effect re-runs) unsubscribe then immediately re-subscribe.
3. `supabase.channel(sameName)` returned the **still-subscribed** channel; calling `.on()` again threw.
4. No Error Boundary → **blank white page** on Command Center / teacher routes after auth succeeded.

Evidence from Playwright: `PAGEERROR` on timers channel; `command_body_len=0`.

## Fix

- `src/lib/realtime.ts` — unique channel names + safe remove
- Updated all Realtime hooks/pages (timers, mirror, session, whiteboard, presentation, clues, leaderboard)
- `ErrorBoundary` at app root, routes, and Command Center
- Safer Command Center stage subtitle null-guard

## Verification (`e2e-white-screen-report.json`)

- `pass: true`
- `errors: []`
- Dashboard + reload render OK
- Command Center title + `stage-next` visible
