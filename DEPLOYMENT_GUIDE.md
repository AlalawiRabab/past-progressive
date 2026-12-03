# Deployment Guide

## Local

1. `npm install`
2. Configure `.env.local` from `.env.example`
3. Apply SQL migrations in Supabase
4. Enable Anonymous Auth
5. `npm run dev`

## GitHub Pages

1. Approve `READINESS_REPORT.md` before first production publish.
2. Repository name should match `VITE_BASE_PATH` (default `/past-progressive/`).
3. Settings → Pages → Source: GitHub Actions.
4. Add secrets:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (publishable/anon only — never service/secret)
5. Push to `main`/`master` or run the Deploy workflow (`.github/workflows/deploy.yml`).
6. App URL shape: `https://<user>.github.io/past-progressive/#/`
7. Do not commit `.env.local`, `.auth/`, or local E2E artifacts.

## Microsoft Teams classroom

1. Teacher opens Command Center + Presentation Mode in a separate window.
2. Share screen (16:9 presentation page). Optionally share computer sound after Enable Audio.
3. Students join the web app on their devices with the session code (breakout rooms for voice).
4. Observers scan QR / open invitation link.
5. Do not assume breakout participants automatically see the main meeting share — share approved content inside the platform too.
