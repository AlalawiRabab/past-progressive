# REALTIME_ARCHITECTURE — V2

## Pattern (every live surface)

1. **Hydrate** authoritative rows from PostgreSQL
2. **Subscribe** with `createUniqueChannel(prefix)` — never reuse a subscribed channel for new `.on()`
3. **Patch UI** from `postgres_changes` (or full refresh for aggregate mirrors)
4. **On** `CHANNEL_ERROR` / `TIMED_OUT` / browser online → **refetch** and resubscribe
5. LocalStorage / Zustand = UX cache only

## Channel naming

`{domain}:{sessionId}:{uuid}` via `src/lib/realtime.ts`

| Domain | Tables |
|--------|--------|
| `whiteboard` | `whiteboard_items`, `whiteboard_sections` |
| `mirror` | teams, participants, submissions, signals, completions, items |
| `session` | `lesson_sessions` |
| `timers` | timer tables |
| `presentation` | `presentation_states` |
| `completion-bell` | `mission_completion_events` |

## Connection indicator

Statuses: `offline` | `connecting` | `live` | `synchronizing` | `reconnecting` | `error`  
Never show Live unless `SUBSCRIBED`.

## Auth & RLS

Realtime delivery respects SELECT policies. After migration 007, students only receive their team’s `whiteboard_items` events; teachers receive all session rows.

## Missed events

Treat Realtime as hint, not ledger. Any gap → refetch session-scoped query.
