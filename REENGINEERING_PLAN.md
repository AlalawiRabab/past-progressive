# REENGINEERING_PLAN — V2

## Safe rollback

- Tag: `release-pages-v1` @ `b362670`
- Branch: `reengineering/v2-realtime-content`
- Production Pages remains previous deploy until manual acceptance

## Phase 1 — Critical technical core (current)

1. PostgreSQL as SSOT for session, membership, whiteboards, timers, presentation, signals, completions
2. Realtime: fetch → subscribe → UI; refetch on reconnect; unique channels
3. Team isolation UI + RLS + API
4. Collaborative sticky whiteboards with server locks
5. Teacher Command Center mirror with live card text
6. Completion bell on teacher with dedupe + Enable Sounds
7. Help signal DB acknowledge
8. Presentation separate window + DB mode
9. Session recovery for student auth + membership
10. Migration 007 / APPLY_007_ONLY.sql (manual)

## Phase 2 — Lesson Content Studio

Draft / preview / publish, media libraries, stage builder, mission/clue/assessment editors — after Phase 1 verification.

## Phase 3 — Cross-device tests

Independent browser contexts + GitHub Pages test deploy + security API checks.

## Phase 4 — Final educational media

Teacher loads final assets via Content Studio; no code change required.
