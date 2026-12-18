# Hargeisa Gym — Offline Fitness PWA (v4.0.0)

An installable, offline-first workout app: 5-day muscle-building split, 20 exercise illustrations,
rest timer, weekly completion tracking, body-weight trend chart and JSON backup/restore.
No build step, no dependencies, no server — plain HTML, CSS and ES modules.

## Project structure

```
index.html            App shell (semantic, accessible markup)
manifest.json         PWA manifest
sw.js                 Service worker (pre-cache + offline strategy)
css/styles.css        Design tokens + components
js/
  app.js              Controller: state, rendering, event delegation
  data.js             Training program, guide text, app metadata
  db.js               IndexedDB wrapper, backup/restore with validation
  timer.js            Drift-free rest timer + beep/vibration
  charts.js           Inline-SVG weight chart
  utils.js            Escaping, dates, parsing helpers
icons/                App icons (from your logo)
assets/exercises/     20 exercise illustrations (SVG)
assets/banners/       Hero, day and recovery banners (SVG)
tools/
  generate_illustrations.py   Regenerates every image in assets/
  update_precache.py          Refreshes the file list in sw.js
```

## Install on iPhone
1. Upload **everything in this folder** (except `tools/` if you like) to the root of an HTTPS static host
   (GitHub Pages, Netlify, Cloudflare Pages…).
2. Open the site in **Safari**, wait for it to load once while online.
3. Share → **Add to Home Screen**. It now works fully offline.

ES modules and service workers need HTTP(S): opening `index.html` directly from disk will not work.
To test locally: `python3 -m http.server 8000` and open http://localhost:8000.

## Updating the app
1. Edit the program in `js/data.js` (exercises have stable ids; keep them if you rename).
2. Run `python3 tools/update_precache.py`.
3. Bump `CACHE_VERSION` in `sw.js` and `APP.version` in `js/data.js`, then re-upload.

## Data
IndexedDB database `HargeisaGymDB` (v2), stored only on the device:
`exercises`, `completions` (per week + day), `sessions`, `weights`, `settings`.
Progress now resets each Monday automatically; past sessions stay in history.
Use **Progress → Export backup** regularly: Safari can clear website data. Backups merge on import.

## What changed from v3
- Split one 100-line file into modules; no inline handlers; all dynamic text is HTML-escaped.
- Real exercise images (the old build pointed to 20 JPGs that were not included) plus banners.
- Weekly completion no longer carries over forever; sessions derive from checked exercises.
- "TODAY" marks the real weekday; weekends show a recovery card.
- Timer uses timestamps (accurate when backgrounded), progress ring, sound + vibration, exercise-specific rest.
- Weight: comma decimals, delete entries, trend chart. Validated, merge-safe backup import.
- Accessibility: labels, focus handling, 44px targets, dialog focus trap, reduced-motion, 16px inputs (no iOS zoom).
- Service worker: network-first pages, stale-while-revalidate assets, automatic old-cache cleanup.

## Notes
This is a PWA, not an App Store IPA. The illustrations are original vector drawings; they are visual aids,
so follow the written cues and have a trainer check your form.
