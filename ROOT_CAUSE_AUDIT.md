# ROOT_CAUSE_AUDIT — Master Prompt V2

**Branch:** `reengineering/v2-realtime-content`  
**Rollback tag:** `release-pages-v1` (`b362670`)  
**Audit date:** 2026-12-03  
**Supabase project:** `sztbmermjwtpvhqyhywz`

## Why prior E2E (25/25) missed classroom failures

| Gap | Effect |
|-----|--------|
| Single Playwright browser / shared storage | No independent student phone vs teacher laptop identities |
| Assertions checked counts / DOM presence | Did not assert sticky **text** on teacher mirror |
| Same-context Realtime | Did not prove RLS-filtered cross-device delivery |
| Student whiteboard route reused teacher 2×2 UI | Isolation never asserted as “only my team” |
| Bell asserted insert / student UX | Did not assert **teacher** audio + visual from independent device |
| Presentation mode toggled in-page | Did not test separate window driven by Command Center |
| Reload used persisted auth in one profile | Did not cover anon re-auth / re-join creating a new `auth.uid()` |

---

## Issues

### 1. Student writings do not appear automatically for the teacher

| Field | Detail |
|-------|--------|
| **Problem** | Teacher Command Center / Live Mirror show online counts and board **counts**, not sticky card text. |
| **Root cause** | `fetchLiveTeamStates` only selects `whiteboard_items.team_id,status` for counting. Mirror UI renders `team_submissions`, not whiteboard stickies. Teacher must open Whiteboard page to see cards. |
| **Files** | `src/services/mirror.ts`, `src/pages/teacher/LiveMirrorPage.tsx`, `src/pages/teacher/CommandCenterPage.tsx` |
| **Tables / policies** | `whiteboard_items` (SELECT OK for teacher via `is_session_teacher`) |
| **Proposed fix** | Include recent active item texts + authors in mirror payload; render Live Mission Mirror stickies; wire Command Center 2×2 to same data. |
| **Fix status** | Implemented in V2 Phase 1 (this branch). |
| **Success proof** | Sticky text from student device appears in Mirror/Command without refresh. |

### 2. Team activities do not reflect live on teacher board

| Field | Detail |
|-------|--------|
| **Problem** | Help / completion / board activity feel stale or incomplete. |
| **Root cause** | Mirror refreshes on Realtime, but help response buttons in Command Center only `setNote` and do **not** call DB update. Completion sound plays on **student** device (`MissionBell`), not teacher. `unlockAudio()` required before any tone; mute button is the only unlock path and defaults locked. |
| **Files** | `CommandCenterPage.tsx`, `MissionBell.tsx`, `lib/audio.ts`, `useLiveMirror.ts` |
| **Tables** | `team_signals`, `mission_completion_events` |
| **Proposed fix** | Teacher completion-bell hook with event-id dedupe; enable-sounds CTA; wire signal acknowledge to DB; show signal ids in mirror. |
| **Fix status** | Implemented in V2 Phase 1. |
| **Success proof** | Help row updates in DB + student sees response; teacher hears/sees bell once per event id. |

### 3. Refresh loses writings / membership

| Field | Detail |
|-------|--------|
| **Problem** | After refresh, cards or team membership appear gone. |
| **Root cause** | (A) `StudentJoinPage` always `signInAnonymously()` → new `auth.uid()` on re-join; old membership orphaned. (B) `AuthBootstrap` restores **teacher** only, not student `session_participants`. (C) Local zustand can show a participant while Supabase auth is a different anon user → RLS hides items. |
| **Files** | `StudentJoinPage.tsx`, `AuthBootstrap.tsx`, `sessionStore.ts` |
| **Tables** | `session_participants`, `whiteboard_items` RLS |
| **Proposed fix** | Reuse existing anon session; restore membership from DB on boot; upsert/rejoin by `(session_id, user_id)`; never treat localStorage as SSOT. |
| **Fix status** | Implemented in V2 Phase 1. |
| **Success proof** | Refresh restores same team + same sticky cards under same auth user. |

### 4. Student can see all teams / boards

| Field | Detail |
|-------|--------|
| **Problem** | Student whiteboard shows full 2×2. |
| **Root cause** | UI maps `TEAM_ORDER` for everyone. RLS `whiteboard_items_select` allows **any** session participant to SELECT **all** teams’ items. |
| **Files** | `WhiteboardPage.tsx`, `supabase/migrations/202603220002_rls.sql` |
| **Tables / policies** | `whiteboard_items_select`, missing `is_team_member` helper |
| **Proposed fix** | UI filter to `myTeamKey`; migration 007 team-scoped SELECT/INSERT/UPDATE; API filter by team for students. |
| **Fix status** | Implemented in V2 Phase 1 (UI + APPLY_007). |
| **Success proof** | Student UI one board; direct API SELECT of other team items returns empty/denied. |

### 5. Completion bell unreliable

| Field | Detail |
|-------|--------|
| **Problem** | Teacher does not get reliable bell. |
| **Root cause** | Sound on student; teacher never plays on `mission_completion_events`; autoplay policies; no event-id dedupe on teacher; no persistent “sounds enabled” classroom gate. |
| **Files** | `MissionBell.tsx`, `CommandCenterPage.tsx`, `lib/audio.ts` |
| **Tables** | `mission_completion_events` (idempotency_key exists) |
| **Proposed fix** | Teacher-side listener + visual toast + `playedEventIds` Set; Enable Classroom Sounds; student UI confirmation without relying on teacher hearing student device. |
| **Fix status** | Implemented in V2 Phase 1. |
| **Success proof** | After Enable Sounds, one visual+audio alert per new event id; refresh does not re-fire. |

### 6. Presentation Mode not synced with teacher commands

| Field | Detail |
|-------|--------|
| **Problem** | Presentation does not follow Command Center as a separate share window. |
| **Root cause** | Modes changed on Presentation page itself; Command Center only `navigate`s. Payload is mode-only; no whiteboard/timer/clue command surface from CC. |
| **Files** | `PresentationPage.tsx`, `presentation.ts`, `CommandCenterPage.tsx` |
| **Tables** | `presentation_states` |
| **Proposed fix** | `window.open` presentation; expand state (mode + focus team + flags); CC buttons write DB; presentation hydrates + realtime. |
| **Fix status** | Partial Phase 1 (open window + richer mode + live board view); full stage catalog in later pass. |
| **Success proof** | Separate window updates when CC changes mode; board stickies live when mode=whiteboard. |

### 7. Timers / team signals not reliably synced

| Field | Detail |
|-------|--------|
| **Problem** | Timers/signals feel out of sync across devices. |
| **Root cause** | Timers are DB-backed but reconnect does not force refetch on channel status `CHANNEL_ERROR`/`TIMED_OUT`. Signal acknowledge UI broken (see #2). ConnectionStatus binary Live/Offline without Synchronizing/Reconnecting. |
| **Files** | `useTimersRealtime.ts`, `useLiveMirror.ts`, `useWhiteboardRealtime.ts`, `ConnectionStatus.tsx` |
| **Proposed fix** | Shared sync status + refetch-on-reconnect; fix signal writes; show remaining from server timestamps. |
| **Fix status** | Implemented in V2 Phase 1 core hooks. |
| **Success proof** | After reconnect, timer remaining matches DB; signals update both sides. |

### 8. Central teacher control of whiteboards insufficient

| Field | Detail |
|-------|--------|
| **Problem** | Lock All is UI-only; students can still INSERT if they bypass UI. |
| **Root cause** | `locks` checked in React `addCard` only; INSERT policy allows any participant any team. Also `whiteboard_sections` had RLS enabled with **no policies** (deny-all), so lock rows often could not be read/written reliably. |
| **Files** | `useWhiteboardRealtime.ts`, RLS policies |
| **Tables** | `whiteboard_sections.is_locked` |
| **Proposed fix** | Migration 007: `can_write_whiteboard_team`; WITH CHECK rejects locked sections; add sections select/teacher-write policies. |
| **Fix status** | Implemented in APPLY_007. |
| **Success proof** | Locked section INSERT fails via API even if UI forced. |

### 9. Tests ≠ real multi-device operation

| Field | Detail |
|-------|--------|
| **Problem** | Green E2E did not equal classroom readiness. |
| **Root cause** | Architecture of tests (shared context, weak assertions) — see table above. |
| **Proposed fix** | New cross-device Playwright projects + manual acceptance checklist; readiness blocked until teacher manual OK. |
| **Fix status** | Docs + checklist; automated cross-device suite in Phase 3. |

---

## Implementation tracking

| Area | Status |
|------|--------|
| Rollback tag + reengineering branch | Done |
| ROOT_CAUSE_AUDIT | Done |
| APPLY_007 team isolation + locks + sections RLS | Requires manual apply on Supabase |
| APPLY_008 Content Studio + storage | Requires manual apply on Supabase |
| UI team isolation | Done (code) |
| Live sticky mirror | Done (code) |
| Student auth recovery | Done (code) |
| Teacher bell + sounds gate | Done (code) |
| Presentation window control | Partial (code) |
| Lesson Content Studio | Done (code UI) — needs APPLY_008 |
| Cross-device script | Done (`npm run test:e2e:cross-device`) |
| Manual classroom acceptance | Required — **Not Ready** until teacher signs off |
