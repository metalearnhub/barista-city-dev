# Barista City · Dev

Dijae's development build of Barista City. New work lands here first, then gets promoted to the public Beta.

- Dev (this repo): https://metalearnhub.github.io/barista-city-dev/
- Beta (public): https://apps.dijaedadula.com/games/barista-city/ (repo metalearnhub/barista-city)

## How it differs from Beta
- `index.html` has one `<!--DEV-ONLY-->` line: sets `BC_ENV='dev'`, points share and challenge links to the public Beta, and keeps a one-time backup of the save it found (`barista-city-v1-backup-dev`).
- `manifest.json` installs as "Barista City Dev", so it sits beside the Beta app.
- `sw.js` uses the cache prefix `bc-dev-` and only clears its own caches.
- It shares saved progress with the old metalearnhub.github.io/barista-city copy (same site). Beta keeps its own progress. Use Settings > Export progress / Import progress to move it.

## Workflow
1. Edit the parts in `src/`, then `sh src/build.sh` (writes `game.js`).
2. Bump `?v=N` in `index.html` and `VERSION` in `sw.js`, commit and push. Test on the Dev link.
3. When it's ready: `sh promote.sh <clone of barista-city> <N>`, check, then commit and push the Beta repo.

`src/backend/bc-edge-function.ts` is the Supabase edge function `bc` (survey, update emails, download links).
