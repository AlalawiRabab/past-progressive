# V2 Preview Test Deploy (does NOT replace production Pages)

**Commit / Build ID:** `2921581`  
**Branch:** `reengineering/v2-realtime-content`  
**Rollback tag:** `release-pages-v1`  
**Production (unchanged):** https://alalawirabab.github.io/past-progressive/

On the home page footer you must see:  
`Build 2921581 · reengineering/v2-realtime-content`

## HTTPS preview (Cloudflare quick tunnel)

**Base:** https://sustainable-calgary-victorian-jimmy.trycloudflare.com/past-progressive/

| Portal | Link |
|--------|------|
| Home | https://sustainable-calgary-victorian-jimmy.trycloudflare.com/past-progressive/#/ |
| Teacher | https://sustainable-calgary-victorian-jimmy.trycloudflare.com/past-progressive/#/teacher/login |
| Command Center | https://sustainable-calgary-victorian-jimmy.trycloudflare.com/past-progressive/#/teacher/command |
| Student | https://sustainable-calgary-victorian-jimmy.trycloudflare.com/past-progressive/#/student/join |
| Presentation | https://sustainable-calgary-victorian-jimmy.trycloudflare.com/past-progressive/#/teacher/presentation |
| Observers | https://sustainable-calgary-victorian-jimmy.trycloudflare.com/past-progressive/#/observer/join |
| Content Studio | https://sustainable-calgary-victorian-jimmy.trycloudflare.com/past-progressive/#/teacher/content-studio |

Fallback tunnel: https://chatty-women-hope.loca.lt/past-progressive/#/  
(loca.lt may show a click-through page first)

## Same Wi‑Fi LAN (if tunnel blocked)

`http://192.168.0.196:4173/past-progressive/#/`  
(Use your PC’s current LAN IP if different.)

## Manual acceptance (demo content)

Follow `MANUAL_ACCEPTANCE_CHECKLIST_AR.md` (30 steps).  
1) Teacher login → create session → note join code  
2) Student phone joins → write sticky → appears on teacher Command Center without refresh  
3) Enable Sounds → Mission Completed → visual + sound once  
4) Lock board → student cannot write  
5) Open Presentation window → Show Board → new stickies appear  
6) Content Studio → create demo draft → optional tiny image upload → publish  

After you create a session, tell me the join code (or re-run locally):  
`node scripts/v2-acceptance-probe.mjs YOUR_CODE`

## Important

- Production GitHub Pages was **not** replaced.  
- Tunnel URLs die when this PC stops preview/cloudflared.  
- Final Pages publish waits for your approval after the real device test.
