# Teacher Login: Normal Browser vs Playwright

## Comparison

| Check | Normal browser | Playwright E2E (before fix) |
|-------|----------------|-----------------------------|
| App URL | `http://127.0.0.1:4173/past-progressive/` | Same base + `#/teacher/login` |
| Playwright `baseURL` / `webServer` | N/A (manual) | `playwright.config.ts` → `http://127.0.0.1:4173/past-progressive/` + preview on 4173 |
| Build / bundle | `dist` via preview | Same preview / same hashed JS |
| Supabase project in bundle | `sztbmermjwtpvhqyhywz` | Same (verified in served asset) |
| Env files | `.env.local` only | No `.env`, `.env.production`, `.env.e2e.local` |
| Process env overrides | unset for VITE_* / TEACHER_* | unset |
| Auth API | `*.supabase.co/auth/v1/token` | Same host when request fires |
| Mock auth | None | None |
| Autofill by script | N/A | Previously optional; **disabled** |
| Service worker | Allowed (PWA) | Was **blocked** (`serviceWorkers: 'block'`) — now aligned with normal browser |
| Form submit source | React state (worked when typing) | React state could desync from DOM autofill/password managers → `Invalid login credentials` |

## Root cause

1. **Primary:** Login submitted **React controlled state** (`email` / `password`) instead of the live DOM values. In Playwright Chromium, password-manager / autofill / some input paths can update the visible inputs without reliably syncing controlled React state, so `signInWithPassword` received empty or stale credentials → Supabase `Invalid login credentials`, while the same password worked in a normal browser session where typing fully drove `onChange`.
2. **Contributing:** E2E used `serviceWorkers: 'block'` and optional autofill paths; not the main auth reject cause, but increased environment drift.
3. **Session restore gap:** Even with valid Supabase `localStorage`, the app required zustand `participant` — fixed with `AuthBootstrap` + gitignored `.auth/teacher.json` storageState.

## Fixes applied

- `TeacherLoginPage`: submit via `FormData` + `name=email|password` + `onInput` sync
- `AuthBootstrap`: restore teacher participant from existing Supabase session
- E2E: manual login only (no autofill), no mid-login reload, auth network status logging (no secrets), optional `.auth/teacher.json`
- Diagnostic: `node scripts/diagnose-teacher-login.mjs`

## Do not

- Re-run SQL / weaken RLS / print passwords / delete teacher account
