# Design System — Light Pastel Detective

## Default theme

**Light only.** Soft ivory backgrounds, pastel team colors, dark readable text.

## Tokens

Centralized in `src/styles/tokens.css`:

- Surfaces: Ivory `#FFFDF8`, Warm White, Cream
- Accents: Lavender, Sky Blue, Blush Pink, Mint, Butter Yellow, Peach
- Text: `#3A3550` primary, `#2F2A45` headings
- Borders: `#E8E4F2`
- Shadows: soft card elevation (no harsh dark UI)

## Typography

- Display: Nunito
- Body: Poppins
- Arabic/RTL: Tajawal

## Teams

| Team | Background | Accent | Icon |
|------|------------|--------|------|
| Time Detectives | `#E9E1FF` | `#8062B9` | Clock |
| Secret Agents | `#DCEEFF` | `#407DAA` | Fingerprint |
| Mystery Hunters | `#F8DCEB` | `#B35888` | Search |
| Code Breakers | `#D9F5EF` | `#328B77` | Key |

## Motion

Framer Motion for story/mission transitions. Honor `prefers-reduced-motion`.

## Components

Reusable UI lives in `src/components/ui/*` and must consume CSS variables — do not hardcode random hex values in feature pages when a token exists.
