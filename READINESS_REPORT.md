# READINESS_REPORT — V2

**Verdict: Not Ready for the applied Grade-5 lesson.**

Classroom dry-run failures invalidated the previous “25/25 E2E + Pages” readiness claim. Reengineering is in progress on branch `reengineering/v2-realtime-content` with rollback tag `release-pages-v1`.

## What is done in code (this branch)

- Root-cause audit and architecture docs
- Live Mission Mirror / Command Center show sticky **text**, not counts only
- Student whiteboard shows **own team only**
- Student anonymous auth reused; membership restored from DB
- Teacher completion bell with Enable Sounds + event-id dedupe
- Help responses write to `team_signals`
- Presentation can open in a separate window; whiteboard mode shows live stickies
- Realtime reconnect refetch + richer sync status
- Migration `APPLY_007_ONLY.sql` ready for **manual** apply (team RLS + lock enforcement)

## Blockers before final Pages replace

1. Apply APPLY_007 on Supabase project `sztbmermjwtpvhqyhywz`
2. Deploy/test this branch on a Pages test path or preview
3. Complete `MANUAL_ACCEPTANCE_CHECKLIST_AR.md` on real devices
4. Apply `APPLY_008_ONLY.sql` and verify Content Studio draft/publish/upload
5. Phase 3 cross-device automated tests + Pages test deploy

## Do not treat as Passed

- Old E2E 25/25
- Content Studio flows
- Final educational media
