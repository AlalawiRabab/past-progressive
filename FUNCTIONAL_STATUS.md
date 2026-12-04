# Functional Status Matrix — English Detective Agency (V2 Reengineering)

Generated: 2026-12-03  
Branch: `reengineering/v2-realtime-content`  
Rollback: `release-pages-v1`

## Readiness verdict

**Not Ready for live lesson** until:

1. Teacher applies `supabase/APPLY_007_ONLY.sql`
2. Cross-device / Pages test pass
3. Manual acceptance checklist signed off

Prior headed E2E 25/25 is **historical only** — it did **not** prove multi-device classroom sync.

## Phase 1 code status

| Area | Status | Notes |
|------|--------|-------|
| Root-cause audit docs | Passed | `ROOT_CAUSE_AUDIT.md` |
| Git rollback tag + branch | Passed | `release-pages-v1` |
| Live sticky text on teacher mirror | Passed (code) | Requires Manual Verification on devices |
| Student whiteboard UI isolation | Passed (code) | One team section only |
| Student auth reuse / membership restore | Passed (code) | |
| Teacher completion bell + Enable Sounds | Passed (code) | Event-id dedupe |
| Help signal DB acknowledge | Passed (code) | |
| Presentation window + whiteboard mode | Passed (code) | Partial vs full stage catalog |
| Sync status / reconnect refetch | Passed (code) | |
| RLS team isolation + server locks | Requires Manual Verification | Apply APPLY_007 |
| Lesson Content Studio UI | Passed (code) | Needs APPLY_008 + manual verify |
| Content draft/publish/media APIs | Requires Manual Verification | After APPLY_008 |
| Cross-device automated suite | Not Tested | Phase 3 |
| Production Pages replace | Blocked | Wait for manual OK |

## Evidence still required

- Real phone ↔ laptop sticky sync latency measurement
- API attempt to read another team’s items after APPLY_007 → denied/empty
- Bell once per event after refresh
- Locked board INSERT failure via API
