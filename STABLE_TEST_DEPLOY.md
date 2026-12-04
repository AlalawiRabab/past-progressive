# Stable GitHub Pages test site (does not replace production)

**Production (unchanged):** https://alalawirabab.github.io/past-progressive/  
**Rollback tag:** `release-pages-v1`  
**Test repo:** https://github.com/AlalawiRabab/past-progressive-v2-test  
**Stable test URL:** https://alalawirabab.github.io/past-progressive-v2-test/

**Commit / Build:** `7c70752` (footer: Build … · main)  
**Source branch:** `reengineering/v2-realtime-content`  
**Supabase:** `sztbmermjwtpvhqyhywz` (unchanged)  
**Base path:** `/past-progressive-v2-test/` · HashRouter preserved  

### Teacher-led sync (2026-12-04)
- Root cause: lobby navigated to `/student/live` but the route was missing → students bounced home.
- Fix: registered `StudentLiveLessonPage`, Start/Next bump `settings.live.stageRevision`, no student Start CTA.
- Command Center: Start Lesson · Close Activity · Resync · live revision/sync timestamps.

## Portal links

| Portal | URL |
|--------|-----|
| Home | https://alalawirabab.github.io/past-progressive-v2-test/#/ |
| Teacher | https://alalawirabab.github.io/past-progressive-v2-test/#/teacher/login |
| Command Center | https://alalawirabab.github.io/past-progressive-v2-test/#/teacher/command |
| Student | https://alalawirabab.github.io/past-progressive-v2-test/#/student/join |
| Presentation | https://alalawirabab.github.io/past-progressive-v2-test/#/teacher/presentation |
| Observers | https://alalawirabab.github.io/past-progressive-v2-test/#/observer/join |
| Content Studio | https://alalawirabab.github.io/past-progressive-v2-test/#/teacher/content-studio |

Invite / QR / presentation links are built from `window.location` + `import.meta.env.BASE_URL`, so they stay on this test host (no localhost).

## Verified

- Home HTML 200  
- JS + CSS 200 with `/past-progressive-v2-test/` asset paths  
- Build id contains commit `9480b58`  
- Production `/past-progressive/` not replaced  
