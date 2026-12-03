# Supabase Setup — English Detective Agency

Project URL: `https://sztbmermjwtpvhqyhywz.supabase.co`  
Frontend key type: **Publishable** (`sb_publishable_…`) — compatible with `createClient`.

## Verified from this machine

| Check | Result |
|-------|--------|
| Auth API health with publishable key | ✅ HTTP 200 |
| `.env.local` created & gitignored | ✅ (`*.local` + explicit `.env.local`) |
| Tables exist (`lesson_sessions`) | ❌ Not applied yet |
| Anonymous Auth | ❌ Disabled |

**Live multi-user features cannot be claimed complete until the manual steps below succeed.**

---

## Manual steps (required in Dashboard)

### A) Apply SQL schema

1. Open [Supabase Dashboard](https://supabase.com/dashboard) → project **sztbmermjwtpvhqyhywz**
2. Go to **SQL** → **New query**
3. Paste the full contents of `supabase/RUN_ALL.sql`
4. Click **Run**
5. Confirm no errors

Equivalent order if pasting separately:

1. `supabase/migrations/202603220001_init.sql`
2. `supabase/migrations/202603220002_rls.sql`
3. `supabase/migrations/202603220003_security_hardening.sql`
4. `supabase/seed.sql`

### B) Enable Anonymous Auth

1. **Authentication** → **Providers** → **Anonymous Sign-Ins**
2. Enable **Allow anonymous sign-ins**
3. Save

Students and observers need this. Teachers use email/password.

### C) Create the first teacher (secure)

**Preferred (Dashboard):**

1. **Authentication** → **Users** → **Add user** → **Create new user**
2. Email: teacher school email  
3. Password: strong unique password  
4. Enable **Auto Confirm User**
5. After creation, open **SQL** and run:

```sql
update public.profiles
set role = 'teacher',
    display_name = 'Rabab Alalawi',
    email = '<TEACHER_EMAIL>'
where id = '<USER_UUID_FROM_AUTH_USERS>';
```

Or, when creating the user via Auth Admin API / Dashboard raw metadata, set user metadata:

```json
{ "role": "teacher", "display_name": "Rabab Alalawi" }
```

The app rejects login unless `profiles.role = 'teacher'`.

### D) Realtime

Migration `003` attempts to add tables to `supabase_realtime`.  
Also verify in Dashboard:

**Database** → **Publications** → `supabase_realtime` includes:

- `lesson_sessions`
- `teams`
- `session_participants`
- `whiteboard_items`
- `team_signals`
- `mission_completion_events`
- `notifications`
- `teacher_evaluations`
- `observer_evaluations`
- `presentation_states`
- `student_answers`
- `score_transactions`

### E) Do NOT put Secret / Service Role key in frontend

Only `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (publishable) belong in `.env.local`.

---

## Incremental migration (required now)

Do **NOT** re-run `RUN_ALL.sql`.

1. SQL → New query
2. Paste `supabase/APPLY_004_ONLY.sql`
3. Run
4. Confirm Realtime publication includes:
   - `team_timers`
   - `team_submissions`
   - `unlocked_clues`
   - `assessment_attempts`
   - `self_assessments`
   - `team_awards`
   - `whiteboards` / `whiteboard_sections` (optional but useful)

## After A–D + APPLY_004

Re-test teacher login, create session, student join, whiteboard sync, timers, assessments.
