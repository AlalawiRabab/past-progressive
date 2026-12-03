# Security

## Secrets

- Frontend may use `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` only.
- **Never** commit service role keys, `.env.local`, or answer keys into the client bundle.
- GitHub Actions may store anon URL/key as repository secrets for Pages builds.

## Auth model

- Teachers: email/password via Supabase Auth.
- Students/Observers: anonymous auth + join code / invitation token.
- Role claims from the client are not trusted; RLS checks `auth.uid()` and session membership.

## RLS highlights

- Teachers manage only their sessions.
- Students read/write only within joined sessions and team permissions.
- Observer invitations must be active; evaluation inserts require open evaluation + participant membership.
- Approved teacher evaluations can be selectively readable; drafts/private notes stay teacher-only.
- Mission completion uses idempotency keys to prevent double-count.

## Privacy

- Collect minimal student identifiers (display name).
- Presentation / public modes hide personal names and private notes by default.
- Support session archive/delete in later admin tooling.
