# Functional Status Matrix — V2 (post APPLY_007/008)

**Commit:** `2921581`  
**Branch:** `reengineering/v2-realtime-content`  
**Rollback:** `release-pages-v1`  
**Generated:** 2026-12-04

## DB verification (live project)

| Check | Result |
|-------|--------|
| 008 `lesson_content_versions` | Passed |
| 008 `lesson_media` | Passed |
| 008 anon cannot create draft | Passed |
| 008 `lesson-media` bucket exists | Passed |
| 008 non-teacher storage write denied | Passed |
| 007 `student_team_id` RPC | Passed |
| 007 `is_team_member(session,team)` RPC | Passed |
| 007 `can_write_whiteboard_team` RPC | Passed |
| Realtime subscribe `whiteboard_items` | Passed |
| Open session for whiteboard write probes | Failed — none open (create session in UI, re-run probe) |
| APPLY order 008→007 | Compatible (008 additive; 007 policies independent) |

## App / quality

| Check | Result |
|-------|--------|
| `npm run build` | Passed |
| `npm run lint` | Passed (warnings only) |
| Production Pages replaced | **No** (left on `release-pages-v1`) |

## Requires Manual Verification (device checklist)

Whiteboard live mirror, locks, bell+Enable Sounds, help, presentation window, timers, Content Studio teacher upload/publish — use `MANUAL_ACCEPTANCE_CHECKLIST_AR.md` on the preview URL after creating a session.

Re-run API suite after session exists:
`node scripts/v2-acceptance-probe.mjs <JOIN_CODE>`
